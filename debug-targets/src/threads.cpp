#include <stdio.h>
#include <thread>
#include <chrono>
#include <mutex>
#include <vector>

/*
 * threads.cpp
 * Test application for multi-threaded debugging.
 * Tests: thread list, thread switching, breakpoint behavior per thread, thread synchronization
 */

std::mutex printMutex;

void worker_thread(int thread_id, int iterations) {
  for (int i = 0; i < iterations; ++i) {
    {
      std::lock_guard<std::mutex> lock(printMutex);
      printf("Thread %d: iteration %d\n", thread_id, i);
    }

    std::this_thread::sleep_for(std::chrono::milliseconds(10));
  }
}

void fast_worker(int thread_id) {
  int local_counter = 0;
  printf("Fast worker %d started\n", thread_id);

  for (int i = 0; i < 100; ++i) {
    local_counter += i;
  }

  printf("Fast worker %d finished, counter=%d\n", thread_id, local_counter);
}

void slow_worker(int thread_id) {
  int accumulator = 0;
  printf("Slow worker %d started\n", thread_id);

  for (int i = 0; i < 50; ++i) {
    accumulator += (i * i);
    std::this_thread::sleep_for(std::chrono::milliseconds(5));
  }

  printf("Slow worker %d finished, accumulator=%d\n", thread_id, accumulator);
}

int main(int argc, char *argv[]) {
  printf("=== Threads Debug Target ===\n");

  printf("\n--- Creating worker threads ---\n");
  std::vector<std::thread> threads;

  threads.push_back(std::thread(worker_thread, 1, 3));
  threads.push_back(std::thread(worker_thread, 2, 3));
  threads.push_back(std::thread(worker_thread, 3, 3));

  printf("\n--- Main thread doing work ---\n");
  int main_local = 42;
  printf("Main thread local var: %d\n", main_local);

  printf("\n--- Creating fast and slow workers ---\n");
  std::thread fast1(fast_worker, 10);
  std::thread slow1(slow_worker, 20);

  printf("\n--- Waiting for all threads ---\n");
  for (auto &t : threads) {
    t.join();
  }

  fast1.join();
  slow1.join();

  printf("\n=== All threads completed ===\n");
  printf("Main thread finished\n");

  return 0;
}
