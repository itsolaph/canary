import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Continuous nightly documentation reliability sweep
crons.daily(
  "refresh-ecosystem-wall-timestamps",
  { hourUTC: 6, minuteUTC: 0 },
  internal.wall.markScheduledHeartbeat
);

export default crons;
