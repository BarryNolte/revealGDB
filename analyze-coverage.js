#!/usr/bin/env node
const fs = require('fs');

const coverage = JSON.parse(fs.readFileSync('./.coverage-tmp/coverage-final.json', 'utf-8'));
const secondaryPath = Object.keys(coverage).find(k => k.includes('secondary.tsx'));
const data = coverage[secondaryPath];

if (!data) {
  console.log('No data');
  process.exit(0);
}

console.log('=== Uncovered Branches in secondary.tsx ===\n');

const branchMap = data.branchMap;
const branchCounts = data.b;

// Get line source for reference
const sourceFile = fs.readFileSync('./src/renderer/secondary.tsx', 'utf-8');
const lines = sourceFile.split('\n');

let uncoveredCount = 0;
for (const [branchId, branchInfo] of Object.entries(branchMap)) {
  const counts = branchCounts[branchId];
  if (!counts) continue;
  
  const startLine = branchInfo.loc.start.line;
  const sourceLine = lines[startLine - 1];
  
  for (const [armIdx, count] of Object.entries(counts)) {
    if (count === 0) {
      uncoveredCount++;
      console.log(`Branch ${branchId}, Arm ${armIdx} (Line ${startLine}): ${branchInfo.type}`);
      console.log(`  Source: ${sourceLine?.trim()}\n`);
    }
  }
}

console.log(`\nTotal uncovered branch arms: ${uncoveredCount}`);
