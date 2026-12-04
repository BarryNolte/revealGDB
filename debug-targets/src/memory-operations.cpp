#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/*
 * memory-operations.cpp
 * Test application for memory inspection and heap operations.
 * Tests: memory view, hex editor, pointer dereferencing, heap allocation
 */

struct Node {
  int value;
  char name[32];
  struct Node *next;
};

class LinkedList {
 public:
  LinkedList() : head(nullptr), size(0) {}

  void add(int value, const char *name) {
    Node *newNode = new Node();
    newNode->value = value;
    strncpy(newNode->name, name, sizeof(newNode->name) - 1);
    newNode->next = nullptr;

    if (head == nullptr) {
      head = newNode;
    } else {
      Node *current = head;
      while (current->next != nullptr) {
        current = current->next;
      }
      current->next = newNode;
    }
    size++;
  }

  void print() const {
    printf("LinkedList with %d nodes:\n", size);
    for (Node *current = head; current != nullptr; current = current->next) {
      printf("  Node(value=%d, name=%s)\n", current->value, current->name);
    }
  }

  Node *getHead() const { return head; }
  int getSize() const { return size; }

  ~LinkedList() {
    Node *current = head;
    while (current != nullptr) {
      Node *next = current->next;
      delete current;
      current = next;
    }
  }

 private:
  Node *head;
  int size;
};

void test_array_buffer() {
  int bufferSize = 16;
  int *buffer = new int[bufferSize];

  for (int i = 0; i < bufferSize; ++i) {
    buffer[i] = i * 100;
  }

  printf("Buffer: [");
  for (int i = 0; i < bufferSize; ++i) {
    printf("%d%s", buffer[i], i < bufferSize - 1 ? ", " : "");
  }
  printf("]\n");

  delete[] buffer;
}

void test_pointer_dereferencing() {
  int x = 42;
  int y = 100;
  int z = 200;

  int *ptr1 = &x;
  int *ptr2 = &y;
  int **ptrPtr = &ptr1;

  printf("x=%d (at %p), y=%d (at %p)\n", x, (void *)&x, y, (void *)&y);
  printf("*ptr1=%d, *ptr2=%d, **ptrPtr=%d\n", *ptr1, *ptr2, **ptrPtr);

  *ptr1 = 50;
  ptr1 = &z;
  printf("After modification: *ptr1=%d\n", *ptr1);
}

void test_string_operations() {
  const char *staticStr = "Static String";
  char *heapStr = new char[64];
  strcpy_s(heapStr, 64, "Heap Allocated String");

  char buffer[32];
  strcpy_s(buffer, sizeof(buffer), "Stack String");

  printf("Static: %s\n", staticStr);
  printf("Heap: %s\n", heapStr);
  printf("Stack: %s\n", buffer);

  delete[] heapStr;
}

void test_struct_array() {
  struct Point {
    float x;
    float y;
    float z;
  };

  Point points[5] = {
    {0.0f, 0.0f, 0.0f},
    {1.0f, 1.0f, 1.0f},
    {2.0f, 2.0f, 2.0f},
    {3.0f, 3.0f, 3.0f},
    {4.0f, 4.0f, 4.0f}
  };

  printf("Points array:\n");
  for (int i = 0; i < 5; ++i) {
    printf("  points[%d]: (%.2f, %.2f, %.2f)\n",
           i, points[i].x, points[i].y, points[i].z);
  }
}

int main(int argc, char *argv[]) {
  printf("=== Memory Operations Debug Target ===\n");

  test_array_buffer();
  test_pointer_dereferencing();
  test_string_operations();
  test_struct_array();

  printf("\n=== Linked List Test ===\n");
  LinkedList list;
  list.add(10, "First");
  list.add(20, "Second");
  list.add(30, "Third");
  list.print();

  printf("\n=== Finished ===\n");
  return 0;
}
