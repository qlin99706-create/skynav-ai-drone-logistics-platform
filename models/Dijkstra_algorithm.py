# Dijkstra’s Algorithm (Baseline Shortest Path)
import time
import heapq
import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(__file__)))
from utils.metrics import compute_metrics

class DijkstraPlanner:
    def __init__(self, grid):
        self.grid = grid
        self.rows, self.cols = grid.shape

    def get_neighbors(self, node):
        directions = [(-1,0),(1,0),(0,-1),(0,1)]
        neighbors = []
        for d in directions:
            nr, nc = node[0] + d[0], node[1] + d[1]
            if 0 <= nr < self.rows and 0 <= nc < self.cols:
                if self.grid[nr][nc] == 0:
                    neighbors.append((nr, nc))
        return neighbors

    def plan(self, start, goal):
        start_time = time.time()

        pq = [(0, start)]
        dist = {start: 0}
        parent = {}

        while pq:
            cost, current = heapq.heappop(pq)

            if current == goal:
                path = []
                while current in parent:
                    path.append(current)
                    current = parent[current]
                path = path[::-1]
                return path, compute_metrics(path, start_time=start_time)

            for neighbor in self.get_neighbors(current):
                new_cost = cost + 1
                if neighbor not in dist or new_cost < dist[neighbor]:
                    dist[neighbor] = new_cost
                    parent[neighbor] = current
                    heapq.heappush(pq, (new_cost, neighbor))

        return None, compute_metrics(None, start_time=start_time)