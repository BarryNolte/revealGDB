#include <stdio.h>

/*
 * recursion-stack.c
 * Test application for call stack and frame switching validation.
 * Tests: call stack display, frame switching, local scope changes with recursion
 */

int fibonacci(int n) {
  int fib_n_minus_1 = 0;
  int fib_n_minus_2 = 0;
  int result = 0;

  if (n <= 1) {
    return n;
  }

  fib_n_minus_1 = fibonacci(n - 1);
  fib_n_minus_2 = fibonacci(n - 2);
  result = fib_n_minus_1 + fib_n_minus_2;

  return result;
}

int factorial(int n) {
  int result = 0;
  if (n <= 1) {
    return 1;
  }
  result = n * factorial(n - 1);
  return result;
}

void level_3(int depth) {
  int local_var = 333;
  printf("Level 3: depth=%d, local_var=%d\n", depth, local_var);
}

void level_2(int depth) {
  int local_var = 222;
  printf("Level 2: depth=%d, local_var=%d\n", depth, local_var);
  level_3(depth + 1);
}

void level_1(int depth) {
  int local_var = 111;
  printf("Level 1: depth=%d, local_var=%d\n", depth, local_var);
  level_2(depth + 1);
}

void nested_calls(int depth) {
  int local_var = 1000 + depth;
  printf("Nested call: depth=%d, local_var=%d\n", depth, local_var);
  if (depth < 3) {
    level_1(0);
  }
}

int main(int argc, char *argv[]) {
  printf("=== Recursion and Stack Debug Target ===\n");

  printf("\n--- Fibonacci(5) ---\n");
  int fib_result = fibonacci(5);
  printf("fibonacci(5) = %d\n", fib_result);

  printf("\n--- Factorial(5) ---\n");
  int fact_result = factorial(5);
  printf("factorial(5) = %d\n", fact_result);

  printf("\n--- Nested Function Calls ---\n");
  nested_calls(1);

  printf("\n=== Finished ===\n");
  return 0;
}
