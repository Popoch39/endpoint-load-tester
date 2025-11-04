#!/usr/bin/env bun

import yargs from "yargs";
import { hideBin } from "yargs/helpers";

interface Stats {
  total: number;
  success: number;
  failed: number;
  totalDuration: number;
  minDuration: number;
  maxDuration: number;
  errors: Map<string, number>;
}

async function runLoadTest(
  endpoint: string,
  batchSize: number,
  maxRequestsPerSecond: number,
  totalRequests: number
) {
  const stats: Stats = {
    total: 0,
    success: 0,
    failed: 0,
    totalDuration: 0,
    minDuration: Infinity,
    maxDuration: 0,
    errors: new Map(),
  };

  const delayBetweenBatches = 1000 / (maxRequestsPerSecond / batchSize);
  const startTime = Date.now();

  console.log(`\n🚀 Starting load test...`);
  console.log(`📍 Endpoint: ${endpoint}`);
  console.log(`📦 Batch size: ${batchSize} requests`);
  console.log(`⚡ Max rate: ${maxRequestsPerSecond} req/s`);
  console.log(`🎯 Total requests: ${totalRequests}\n`);

  let requestsSent = 0;

  while (requestsSent < totalRequests) {
    const currentBatchSize = Math.min(batchSize, totalRequests - requestsSent);
    const batchPromises: Promise<void>[] = [];

    for (let i = 0; i < currentBatchSize; i++) {
      const promise = (async () => {
        const reqStartTime = performance.now();
        try {
          const response = await fetch(endpoint);
          const duration = performance.now() - reqStartTime;

          stats.total++;
          stats.totalDuration += duration;
          stats.minDuration = Math.min(stats.minDuration, duration);
          stats.maxDuration = Math.max(stats.maxDuration, duration);

          if (response.ok) {
            stats.success++;
          } else {
            stats.failed++;
            const errorKey = `HTTP ${response.status}`;
            stats.errors.set(errorKey, (stats.errors.get(errorKey) || 0) + 1);
          }
        } catch (error) {
          const duration = performance.now() - reqStartTime;
          stats.total++;
          stats.failed++;
          stats.totalDuration += duration;

          const errorKey =
            error instanceof Error ? error.message : "Unknown error";
          stats.errors.set(errorKey, (stats.errors.get(errorKey) || 0) + 1);
        }
      })();

      batchPromises.push(promise);
    }

    await Promise.all(batchPromises);
    requestsSent += currentBatchSize;

    // Display real-time stats
    displayStats(stats, requestsSent, totalRequests, startTime);

    // Wait before next batch to respect rate limit
    if (requestsSent < totalRequests) {
      await Bun.sleep(delayBetweenBatches);
    }
  }

  console.log("\n✅ Load test completed!\n");
  displayFinalStats(stats, startTime);
}

function displayStats(
  stats: Stats,
  requestsSent: number,
  totalRequests: number,
  startTime: number
) {
  const elapsed = (Date.now() - startTime) / 1000;
  const actualRate = stats.total / elapsed;
  const successRate = stats.total > 0 ? (stats.success / stats.total) * 100 : 0;
  const avgDuration = stats.total > 0 ? stats.totalDuration / stats.total : 0;

  // Clear previous line and print stats
  process.stdout.write("\r\x1b[K");
  process.stdout.write(
    `Progress: ${requestsSent}/${totalRequests} | ` +
      `Success: ${stats.success} (${successRate.toFixed(1)}%) | ` +
      `Failed: ${stats.failed} | ` +
      `Avg: ${avgDuration.toFixed(0)}ms | ` +
      `Rate: ${actualRate.toFixed(1)} req/s`
  );
}

function displayFinalStats(stats: Stats, startTime: number) {
  const elapsed = (Date.now() - startTime) / 1000;
  const actualRate = stats.total / elapsed;
  const successRate = stats.total > 0 ? (stats.success / stats.total) * 100 : 0;
  const avgDuration = stats.total > 0 ? stats.totalDuration / stats.total : 0;

  console.log("📊 Final Statistics:");
  console.log(`   Total requests: ${stats.total}`);
  console.log(
    `   Successful: ${stats.success} (${successRate.toFixed(1)}%)`
  );
  console.log(`   Failed: ${stats.failed}`);
  console.log(`   Duration: ${elapsed.toFixed(2)}s`);
  console.log(`   Actual rate: ${actualRate.toFixed(1)} req/s`);
  console.log(`\n⏱️  Response Times:`);
  console.log(`   Average: ${avgDuration.toFixed(2)}ms`);
  console.log(
    `   Min: ${stats.minDuration === Infinity ? 0 : stats.minDuration.toFixed(2)}ms`
  );
  console.log(`   Max: ${stats.maxDuration.toFixed(2)}ms`);

  if (stats.errors.size > 0) {
    console.log(`\n❌ Errors:`);
    for (const [error, count] of stats.errors) {
      console.log(`   ${error}: ${count}`);
    }
  }
}

const argv = await yargs(hideBin(process.argv))
  .command(
    "test",
    "Run a load test against an endpoint",
    (yargs) => {
      return yargs
        .option("endpoint", {
          alias: "e",
          type: "string",
          description: "The endpoint URL to test",
          demandOption: true,
        })
        .option("batch", {
          alias: "b",
          type: "number",
          description: "Number of requests per batch",
          default: 10,
        })
        .option("rate", {
          alias: "r",
          type: "number",
          description: "Maximum requests per second",
          default: 100,
        })
        .option("total", {
          alias: "t",
          type: "number",
          description: "Total number of requests to send",
          default: 1000,
        });
    },
    async (argv) => {
      await runLoadTest(
        argv.endpoint,
        argv.batch,
        argv.rate,
        argv.total
      );
    }
  )
  .demandCommand(1, "You need to specify a command")
  .help()
  .alias("help", "h")
  .parse();
