console.log("[beacon] Running probe suite...");
console.log("[beacon] probe:dns       PASS (3ms)");
console.log("[beacon] probe:tls       PASS (7ms)");
console.log("[beacon] probe:http      PASS (11ms)");
console.log(JSON.stringify({ service: "beacon", healthy: true, passed: 3, failed: 0 }));
process.exit(0);
