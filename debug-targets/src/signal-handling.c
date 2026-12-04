#include <stdio.h>
#include <signal.h>
#include <stdlib.h>

/*
 * signal-handling.c
 * Test application for exception and signal handling.
 * Tests: exception catching, signal handling, controlled crashes
 */

volatile int global_signal_count = 0;

void signal_handler(int sig) {
  global_signal_count++;
  printf("Signal handler: caught signal %d (count=%d)\n", sig, global_signal_count);
  if (sig == SIGSEGV) {
    printf("Caught segmentation fault!\n");
    exit(1);
  }
}

void test_signal_registration() {
  printf("Registering signal handler...\n");
  signal(SIGSEGV, signal_handler);
  signal(SIGABRT, signal_handler);
  printf("Signal handler registered\n");
}

void safe_division(int numerator, int denominator) {
  if (denominator == 0) {
    printf("Division by zero caught: %d / %d\n", numerator, denominator);
    return;
  }
  int result = numerator / denominator;
  printf("Safe division: %d / %d = %d\n", numerator, denominator, result);
}

void test_array_bounds() {
  int array[10];
  for (int i = 0; i < 10; ++i) {
    array[i] = i * 100;
  }

  printf("Array contents:\n");
  for (int i = 0; i < 10; ++i) {
    printf("  array[%d] = %d\n", i, array[i]);
  }

  printf("Array bounds test passed\n");
}

void test_null_pointer_check() {
  int *ptr = NULL;

  printf("Testing null pointer handling...\n");
  if (ptr == NULL) {
    printf("Pointer is NULL (safe check)\n");
  }

  int *safe_ptr = malloc(sizeof(int));
  if (safe_ptr != NULL) {
    *safe_ptr = 42;
    printf("Safe pointer value: %d\n", *safe_ptr);
    free(safe_ptr);
  }
}

void test_error_states() {
  printf("Testing various error conditions...\n");

  int values[] = {10, 20, 30, 40, 50};
  int size = sizeof(values) / sizeof(values[0]);

  for (int i = 0; i < size; ++i) {
    if (values[i] == 30) {
      printf("Found special value at index %d\n", i);
    }
  }

  printf("Error state testing completed\n");
}

int main(int argc, char *argv[]) {
  printf("=== Signal Handling Debug Target ===\n");

  test_signal_registration();

  printf("\n--- Testing division by zero ---\n");
  safe_division(100, 5);
  safe_division(100, 2);
  safe_division(100, 0);

  printf("\n--- Testing array bounds ---\n");
  test_array_bounds();

  printf("\n--- Testing null pointer checks ---\n");
  test_null_pointer_check();

  printf("\n--- Testing error states ---\n");
  test_error_states();

  printf("\n=== Finished ===\n");
  printf("Signal handler was triggered %d times\n", global_signal_count);

  return 0;
}
