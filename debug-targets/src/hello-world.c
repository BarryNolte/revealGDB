#include <stdio.h>
#include <stdlib.h>

/*
 * hello-world.c
 * Basic test application for debugger stepping and breakpoint testing.
 * Tests: breakpoints, stepping, resume, variable inspection
 */

void greet(const char *name) {
  printf("Hello, %s!\n", name);
}

int add(int a, int b) {
  int result = a + b;
  return result;
}

int main(int argc, char *argv[]) {
  int x = 10;
  int y = 20;
  int sum = 0;

  printf("Starting hello-world debug target\n");

  greet("World");
  greet("Debugger");

  sum = add(x, y);
  printf("Sum of %d and %d is %d\n", x, y, sum);

  x = 42;
  printf("Modified x to %d\n", x);

  printf("Exiting hello-world debug target\n");
  return 0;
}
