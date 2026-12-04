#include <stdio.h>

/*
 * registers-operations.c
 * Test application for register inspection.
 * Tests: register view accuracy, variable-to-register mapping, optimized code inspection
 */

/* Volatile to prevent compiler optimizations that would eliminate the variables */
volatile int global_a = 0;
volatile int global_b = 0;
volatile int global_c = 0;

int add_numbers(int a, int b, int c, int d) {
  volatile int local1 = a;
  volatile int local2 = b;
  volatile int local3 = c;
  volatile int local4 = d;

  int result = local1 + local2 + local3 + local4;
  return result;
}

void multiply_operations(int x, int y, int z) {
  volatile int prod1 = x * y;
  volatile int prod2 = y * z;
  volatile int prod3 = x * z;

  printf("Products: %d * %d = %d\n", x, y, prod1);
  printf("Products: %d * %d = %d\n", y, z, prod2);
  printf("Products: %d * %z = %d\n", x, z, prod3);
}

void bitwise_operations(int mask, int value) {
  volatile int and_result = mask & value;
  volatile int or_result = mask | value;
  volatile int xor_result = mask ^ value;
  volatile int not_result = ~mask;
  volatile int left_shift = value << 2;
  volatile int right_shift = value >> 1;

  printf("AND: 0x%X & 0x%X = 0x%X\n", mask, value, and_result);
  printf("OR:  0x%X | 0x%X = 0x%X\n", mask, value, or_result);
  printf("XOR: 0x%X ^ 0x%X = 0x%X\n", mask, value, xor_result);
  printf("NOT: ~0x%X = 0x%X\n", mask, not_result);
  printf("Left shift: %d << 2 = %d\n", value, left_shift);
  printf("Right shift: %d >> 1 = %d\n", value, right_shift);
}

void pointer_arithmetic(void) {
  int array[] = {10, 20, 30, 40, 50};
  volatile int *ptr = array;
  volatile int *ptr_end = array + 5;

  printf("Pointer arithmetic:\n");
  printf("  array[0] = %d (ptr = %p)\n", *ptr, (void *)ptr);

  ptr++;
  printf("  array[1] = %d (ptr = %p)\n", *ptr, (void *)ptr);

  ptr += 2;
  printf("  array[3] = %d (ptr = %p)\n", *ptr, (void *)ptr);

  int offset = ptr_end - ptr;
  printf("  Offset from current to end: %d\n", offset);
}

void register_pressure(int a, int b, int c, int d, int e, int f) {
  volatile int r1 = a + b;
  volatile int r2 = c + d;
  volatile int r3 = e + f;
  volatile int r4 = r1 * r2;
  volatile int r5 = r3 * r4;
  volatile int r6 = r5 - 10;

  printf("Register pressure test: a=%d, b=%d, c=%d, d=%d, e=%d, f=%d\n",
         a, b, c, d, e, f);
  printf("Results: r1=%d, r2=%d, r3=%d, r4=%d, r5=%d, r6=%d\n",
         r1, r2, r3, r4, r5, r6);
}

int main(int argc, char *argv[]) {
  printf("=== Registers Operations Debug Target ===\n");

  printf("\n--- Adding numbers ---\n");
  int sum = add_numbers(1, 2, 3, 4);
  printf("Sum: %d\n", sum);

  printf("\n--- Multiply operations ---\n");
  multiply_operations(5, 6, 7);

  printf("\n--- Bitwise operations ---\n");
  bitwise_operations(0xAA, 0x55);

  printf("\n--- Pointer arithmetic ---\n");
  pointer_arithmetic();

  printf("\n--- Register pressure ---\n");
  register_pressure(10, 20, 30, 40, 50, 60);

  printf("\n=== Finished ===\n");
  return 0;
}
