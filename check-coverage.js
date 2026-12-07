#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

// Try to find coverage files
const coverageDir = path.join(__dirname, '.nyc_output', 'vitest');
const tmpDir = path.join(coverageDir, '.tmp');

let coverageFile = null;

if (fs.existsSync(tmpDir)) {
  const files = fs.readdirSync(tmpDir);
  if (files.length > 0) {
    coverageFile = path.join(tmpDir, files[0]);
  }
}

if (!coverageFile || !fs.existsSync(coverageFile)) {
  console.log('Coverage file not found');
  process.exit(0);
}

try {
  const content = fs.readFileSync(coverageFile, 'utf-8');
  const coverage = JSON.parse(content);
  
  const secondaryPath = Object.keys(coverage).find(k => k.includes('secondary.tsx'));
  
  if (!secondaryPath) {
    console.log('No coverage data for secondary.tsx');
    process.exit(0);
  }
  
  const data = coverage[secondaryPath];
  
  if (!data) {
    console.log('No coverage data for secondary.tsx');
    process.exit(0);
  }
  
  const countCovered = (arr) => {
    if (!arr || typeof arr !== 'object') return 0;
    return Object.values(arr).filter(v => v > 0).length;
  };
  
  const countTotal = (arr) => {
    if (!arr || typeof arr !== 'object') return 0;
    return Object.keys(arr).length;
  };
  
  const statementsCovered = countCovered(data.s);
  const statementsTotal = countTotal(data.s);
  const branchesCovered = countCovered(data.b);
  const branchesTotal = countTotal(data.b);
  const functionsCovered = countCovered(data.f);
  const functionsTotal = countTotal(data.f);
  
  console.log('\n=== Coverage for secondary.tsx ===');
  console.log(`Statements: ${(statementsCovered / statementsTotal * 100).toFixed(2)}% (${statementsCovered}/${statementsTotal})`);
  console.log(`Branches: ${(branchesCovered / branchesTotal * 100).toFixed(2)}% (${branchesCovered}/${branchesTotal})`);
  console.log(`Functions: ${(functionsCovered / functionsTotal * 100).toFixed(2)}% (${functionsCovered}/${functionsTotal})`);
  
  // Count uncovered branches
  const uncoveredBranches = [];
  for (const [id, branchData] of Object.entries(data.b || {})) {
    if (typeof branchData === 'object') {
      for (const [idx, count] of Object.entries(branchData)) {
        if (count === 0) {
          uncoveredBranches.push(`Branch ${id}.${idx}`);
        }
      }
    }
  }
  
  if (uncoveredBranches.length > 0) {
    console.log(`\nUncovered branches (${uncoveredBranches.length}):`);
    uncoveredBranches.forEach(b => console.log(`  - ${b}`));
  }
  
} catch (err) {
  console.error('Error reading coverage:', err.message);
  process.exit(1);
}
