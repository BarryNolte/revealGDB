cmake_minimum_required(VERSION 3.15)
project(revealGDB_DebugTargets C CXX)

set(CMAKE_C_STANDARD 11)
set(CMAKE_CXX_STANDARD 14)
set(CMAKE_C_FLAGS_DEBUG "-g -O0")
set(CMAKE_CXX_FLAGS_DEBUG "-g -O0")

# Ensure debug symbols are always included
if(MSVC)
  add_compile_options(/Z7 /Od)
  add_link_options(/DEBUG)
else()
  add_compile_options(-g -O0)
endif()

set(CMAKE_RUNTIME_OUTPUT_DIRECTORY "${CMAKE_BINARY_DIR}/bin")

# 1. Hello World - Basic execution and stepping
add_executable(hello-world src/hello-world.c)

# 2. Data Types - Structure and type inspection
add_executable(data-types src/data-types.c)

# 3. Memory Operations - Heap and pointer testing
add_executable(memory-operations src/memory-operations.cpp)

# 4. Recursion and Stack - Call stack validation
add_executable(recursion-stack src/recursion-stack.c)

# 5. Threads - Multi-threaded debugging
add_executable(threads src/threads.cpp)
if(UNIX AND NOT APPLE)
  target_link_libraries(threads pthread)
endif()
if(APPLE)
  target_link_libraries(threads pthread)
endif()

# 6. Breakpoints - Complex breakpoint scenarios
add_executable(breakpoints src/breakpoints.c)

# 7. Signal Handling - Exception and signal testing
add_executable(signal-handling src/signal-handling.c)

# 8. Registers - Register inspection
add_executable(registers-operations src/registers-operations.c)
