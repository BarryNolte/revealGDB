#include <stdio.h>
#include <stdlib.h>

/*
 * breakpoints.c
 * Test application for complex breakpoint scenarios.
 * Tests: multiple breakpoints, conditional breakpoints, hit counts, breakpoint state changes
 */

void function_a(int value) {
  int result = value * 2;
  printf("function_a: value=%d, result=%d\n", value, result);
}

void function_b(int value) {
  int doubled = value * 2;
  int quadrupled = doubled * 2;
  printf("function_b: value=%d, doubled=%d, quadrupled=%d\n",
         value, doubled, quadrupled);
}

void function_c(int value) {
  int x = value + 10;
  int y = x * 3;
  int z = y - 5;
  printf("function_c: x=%d, y=%d, z=%d\n", x, y, z);
}

void loop_function(int iterations) {
  printf("loop_function: starting with %d iterations\n", iterations);

  for (int i = 0; i < iterations; ++i) {
    int square = i * i;
    int cube = i * i * i;
    if (i % 2 == 0) {
      printf("  Iteration %d: square=%d, cube=%d (EVEN)\n", i, square, cube);
    } else {
      printf("  Iteration %d: square=%d, cube=%d (ODD)\n", i, square, cube);
    }
  }

  printf("loop_function: finished\n");
}

void conditional_function(int x, int y, int z) {
  int sum = x + y + z;
  int product = x * y * z;
  int max_val = x > y ? (x > z ? x : z) : (y > z ? y : z);

  printf("sum=%d, product=%d, max=%d\n", sum, product, max_val);

  if (sum > 100) {
    printf("Sum is greater than 100\n");
  }

  if (product < 50) {
    printf("Product is less than 50\n");
  }
}

int main(int argc, char *argv[]) {
  printf("=== Breakpoints Debug Target ===\n");

  printf("\n--- Function A calls ---\n");
  function_a(5);
  function_a(10);
  function_a(15);

  printf("\n--- Function B calls ---\n");
  function_b(3);
  function_b(7);

  printf("\n--- Function C calls ---\n");
  function_c(2);
  function_c(4);
  function_c(6);

  printf("\n--- Loop function ---\n");
  loop_function(5);

  printf("\n--- Conditional function ---\n");
  conditional_function(10, 20, 30);
  conditional_function(5, 5, 5);
  conditional_function(1, 2, 3);

  printf("\n=== Finished ===\n");
  return 0;
}
