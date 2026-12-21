"""Read a single consistent SOC snapshot. Timestamps are UTC creation times."""
from datetime import datetime, timezone
from math import ceil

from fastapi import HTTPException

import integration
from . import event_service, repository, rules, schemas as s

SECONDS = {"24h": 86400, "7d": 604800, "30d": 2592000}


def window(period, now=None):
    if period == "all":
        return None
    end = int((now or datetime.now(timezone.utc)).timestamp()) + 1
    return end - SECONDS[period], end


def snapshot(source, period):
    try:
        identities = len({d.device_id for d in integration.devices()
                          if source is None or d.data_source == source})
    except HTTPException:
        identities = None
    with repository.connection() as db:
        now = datetime.now(timezone.utc)
        bounds = window(period, now)
        summary = repository.summary(source, window=bounds, db=db, priority_limit=5)
        params = []
        where = " WHERE 1=1"
        if source:
            where += " AND rec.source=?"
            params.append(source)
        if bounds:
            where += " AND unixepoch(rec.timestamp)>=? AND unixepoch(rec.timestamp)<?"
            params.extend(bounds)
        active = " AND rec.status IN ('active','acknowledged')"
        categories = dict(db.execute("""SELECT e.category, COUNT(*) FROM security_alerts rec
            JOIN security_events e ON e.id=rec.event_id""" + where + active +
            " GROUP BY e.category ORDER BY COUNT(*) DESC,e.category", params))

        if bounds:
            start, end = bounds
        else:
            end = int(now.timestamp()) + 1
            oldest = db.execute("SELECT MIN(unixepoch(rec.timestamp)) FROM security_events rec" +
                                where, params).fetchone()[0]
            start = min(oldest if oldest is not None else end, end - 86400)
        bins = {"24h":24, "7d":7, "30d":30, "all":24}[period]
        width = ceil((end-start)/bins)
        start = end - bins * width
        activity = [s.Activity(start=datetime.fromtimestamp(start+i*width,timezone.utc),
                               events=0, alerts=0) for i in range(bins)]
        for name, suffix in (("events",""), ("alerts",active)):
            query = f"""SELECT CAST((unixepoch(rec.timestamp)-?)/? AS INTEGER),COUNT(*)
                        FROM security_{name} rec""" + where + suffix + " GROUP BY 1"
            for index, count in db.execute(query, (start,width,*params)):
                setattr(activity[max(0,min(index,bins-1))],name,count)

        def recent(name):
            return repository.page(name,source,5,0,window=bounds,db=db,items_only=True,
                                   status="outstanding" if name=="alerts" else None)

        ready = identities is not None and event_service.ready()
        health = s.Health(database="available", integration="available" if identities is not None else "unavailable",
                          event_service="validation_only" if ready else "unavailable",
                          detection_enabled=ready and bool(rules.enabled(db)))
        return s.Overview(period=period,source=source,as_of=now,identities=identities,health=health,
                          summary=summary,activity=activity,categories=categories,
                          recent_events=recent("events"),recent_alerts=recent("alerts"))
