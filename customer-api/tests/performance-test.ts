/**
 * Performance Testing Script
 *
 * Usage:
 *   npx ts-node scripts/performance-test.ts
 *
 * Environment Variables:
 *   API_BASE_URL - Base URL of the API (default: http://localhost:3334)
 *   AUTH_TOKEN - Bearer token for authentication
 *   VOUCHER_ID - Test voucher ID
 *   ITERATIONS - Number of test iterations (default: 50)
 */

import axios, { AxiosInstance } from 'axios';
import fs from 'fs';

interface PerformanceStats {
  iterations: number;
  avg: number;
  min: number;
  max: number;
  p50: number;
  p95: number;
  p99: number;
  stdDev: number;
}

interface TestResult {
  endpoint: string;
  times: number[];
  stats: PerformanceStats;
  errors: number;
}

class PerformanceTester {
  private client: AxiosInstance;

  private iterations: number;

  constructor(baseURL: string, authToken: string, iterations = 50) {
    this.iterations = iterations;
    this.client = axios.create({
      baseURL,
      headers: {
        Authorization: `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      timeout: 30000,
    });
  }

  private calculateStats(times: number[]): PerformanceStats {
    const sorted = [...times].sort((a, b) => a - b);
    const avg = times.reduce((a, b) => a + b, 0) / times.length;
    const variance = times.reduce((sum, t) => sum + Math.pow(t - avg, 2), 0) / times.length;

    return {
      iterations: times.length,
      avg: Math.round(avg * 100) / 100,
      min: sorted[0],
      max: sorted[sorted.length - 1],
      p50: sorted[Math.floor(sorted.length * 0.5)],
      p95: sorted[Math.floor(sorted.length * 0.95)],
      p99: sorted[Math.floor(sorted.length * 0.99)],
      stdDev: Math.round(Math.sqrt(variance) * 100) / 100,
    };
  }

  public async testEndpoint(
    name: string,
    method: 'GET' | 'POST',
    url: string,
    data?: Record<string, unknown>,
  ): Promise<TestResult> {
    const times: number[] = [];
    let errors = 0;

    console.log(`\n🔄 Testing: ${name}`);
    console.log(`   Endpoint: ${method} ${url}`);
    console.log(`   Iterations: ${this.iterations}`);

    // Warm-up request
    try {
      if (method === 'GET') {
        await this.client.get(url);
      } else {
        await this.client.post(url, data);
      }
    } catch {
      // Ignore warm-up errors
    }

    // Actual test
    for (let i = 0; i < this.iterations; i++) {
      const start = Date.now();
      try {
        if (method === 'GET') {
          await this.client.get(url);
        } else {
          await this.client.post(url, data);
        }
        times.push(Date.now() - start);
      } catch (error) {
        errors++;
        times.push(Date.now() - start);
      }

      // Progress indicator
      if ((i + 1) % 10 === 0) {
        process.stdout.write(`   Progress: ${i + 1}/${this.iterations}\r`);
      }
    }

    const stats = this.calculateStats(times);

    return { endpoint: `${method} ${url}`, times, stats, errors };
  }

  public printResults(results: TestResult[]): void {
    console.log('\n' + '='.repeat(80));
    console.log('📊 PERFORMANCE TEST RESULTS');
    console.log('='.repeat(80));

    for (const result of results) {
      console.log(`\n📍 ${result.endpoint}`);
      console.log('-'.repeat(60));
      console.log(`   Iterations:  ${result.stats.iterations}`);
      console.log(`   Errors:      ${result.errors}`);
      console.log(`   Average:     ${result.stats.avg}ms`);
      console.log(`   Min:         ${result.stats.min}ms`);
      console.log(`   Max:         ${result.stats.max}ms`);
      console.log(`   P50:         ${result.stats.p50}ms`);
      console.log(`   P95:         ${result.stats.p95}ms`);
      console.log(`   P99:         ${result.stats.p99}ms`);
      console.log(`   Std Dev:     ${result.stats.stdDev}ms`);
    }

    console.log('\n' + '='.repeat(80));
  }

  public exportToJson(results: TestResult[], filename: string): void {
    const output = {
      timestamp: new Date().toISOString(),
      environment: {
        baseUrl: this.client.defaults.baseURL,
        iterations: this.iterations,
      },
      results: results.map((r) => ({
        endpoint: r.endpoint,
        stats: r.stats,
        errors: r.errors,
      })),
    };

    fs.writeFileSync(filename, JSON.stringify(output, null, 2));
    console.log(`\n💾 Results saved to: ${filename}`);
  }
}

async function main(): Promise<void> {
  // Configuration
  const baseUrl = process.env.API_BASE_URL || 'http://localhost:3334';
  const authToken = process.env.AUTH_TOKEN || 'YOUR_AUTH_TOKEN_HERE';
  const voucherId = process.env.VOUCHER_ID || 'test-voucher-id';
  const iterations = parseInt(process.env.ITERATIONS || '50', 10);

  console.log('🚀 Performance Test Script');
  console.log('='.repeat(80));
  console.log(`Base URL: ${baseUrl}`);
  console.log(`Iterations: ${iterations}`);
  console.log(`Voucher ID: ${voucherId}`);

  if (authToken === 'YOUR_AUTH_TOKEN_HERE') {
    console.error('\n❌ Error: Please set AUTH_TOKEN environment variable');
    console.log('   Example: AUTH_TOKEN=xxx npx ts-node scripts/performance-test.ts');
    process.exit(1);
  }

  const tester = new PerformanceTester(baseUrl, authToken, iterations);
  const results: TestResult[] = [];

  // Test 1: Get Voucher Details
  try {
    const voucherDetailsResult = await tester.testEndpoint(
      'Get Voucher Details',
      'GET',
      `/customer/v1/reward/voucher/details/${voucherId}`,
    );
    results.push(voucherDetailsResult);
  } catch (error) {
    console.error('Failed to test voucher details:', error);
  }

  // // Test 2: Get Customer Wallet (if endpoint exists)
  // try {
  //   const walletResult = await tester.testEndpoint('Get Customer Wallet', 'GET', '/api/v1/rewards/wallet');
  //   results.push(walletResult);
  // } catch (error) {
  //   console.log('Skipping wallet test - endpoint may not exist');
  // }

  // // Test 3: Get Rewards List (if endpoint exists)
  // try {
  //   const rewardsListResult = await tester.testEndpoint('Get Rewards List', 'POST', '/api/v1/rewards/list', {
  //     page: 1,
  //     limit: 10,
  //   });
  //   results.push(rewardsListResult);
  // } catch (error) {
  //   console.log('Skipping rewards list test - endpoint may not exist');
  // }

  // Print and export results
  tester.printResults(results);

  const branchName = process.env.BRANCH_NAME || 'unknown';
  const filename = `perf-results-${branchName}-${Date.now()}.json`;
  tester.exportToJson(results, filename);
}

main().catch(console.error);
