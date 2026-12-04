#include <stdio.h>
#include <string.h>
#include <stdbool.h>

/*
 * data-types.c
 * Test application for data type inspection in the debugger.
 * Tests: locals view, variable expansion, type display for structs, unions, arrays
 */

typedef struct {
  int x;
  int y;
  int z;
} Point3D;

typedef struct {
  char name[32];
  int age;
  float height;
  Point3D position;
} Person;

typedef union {
  int intValue;
  float floatValue;
  char charValue;
} DataUnion;

typedef struct {
  int flags;
  unsigned char bytes[8];
  int *dynamicPtr;
} ComplexStruct;

void inspect_primitives(void) {
  int intVar = 42;
  float floatVar = 3.14159f;
  double doubleVar = 2.71828;
  char charVar = 'A';
  bool boolVar = true;

  printf("Primitives: int=%d, float=%f, double=%f, char=%c, bool=%d\n",
         intVar, floatVar, doubleVar, charVar, boolVar);
}

void inspect_arrays(void) {
  int intArray[5] = {1, 2, 3, 4, 5};
  float floatArray[3] = {1.1f, 2.2f, 3.3f};
  char stringArray[32] = "Hello Array";
  int matrix[2][3] = {{1, 2, 3}, {4, 5, 6}};

  printf("Array[0]=%d, Matrix[1][2]=%d, String=%s\n",
         intArray[0], matrix[1][2], stringArray);
}

void inspect_structs(void) {
  Person person = {
    .name = "Alice",
    .age = 30,
    .height = 1.75f,
    .position = {.x = 100, .y = 200, .z = 300}
  };

  printf("Person: %s, age=%d, height=%f, position=(%d, %d, %d)\n",
         person.name, person.age, person.height,
         person.position.x, person.position.y, person.position.z);
}

void inspect_unions(void) {
  DataUnion data1 = {.intValue = 0x41424344};
  DataUnion data2 = {.floatValue = 3.14159f};
  DataUnion data3 = {.charValue = 'Z'};

  printf("Union1: int=%d, Union2: float=%f, Union3: char=%c\n",
         data1.intValue, data2.floatValue, data3.charValue);
}

void inspect_pointers(void) {
  int value = 100;
  int *ptr = &value;
  int **ptrPtr = &ptr;
  const char *strPtr = "Pointer String";

  printf("Value=%d, *ptr=%d, **ptrPtr=%d, strPtr=%s\n",
         value, *ptr, **ptrPtr, strPtr);
}

void inspect_complex(void) {
  int dynData = 42;
  ComplexStruct complex = {
    .flags = 0xDEADBEEF,
    .bytes = {0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08},
    .dynamicPtr = &dynData
  };

  printf("ComplexStruct: flags=0x%X, bytes[0]=0x%02X, *dynamicPtr=%d\n",
         complex.flags, complex.bytes[0], *complex.dynamicPtr);
}

int main(int argc, char *argv[]) {
  printf("=== Data Types Debug Target ===\n");

  inspect_primitives();
  inspect_arrays();
  inspect_structs();
  inspect_unions();
  inspect_pointers();
  inspect_complex();

  printf("=== Finished ===\n");
  return 0;
}
