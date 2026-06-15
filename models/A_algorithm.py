# A* Algorithm (Grid-Based Path Planning)
import heapq
import time
import numpy as np
import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(__file__)))
from utils.metrics import compute_metrics

class AStarPlanner:
    def __init__(self, grid):
        self.grid = grid
        self.rows, self.cols = grid.shape

    def heuristic(self, a, b):
        return np.linalg.norm(np.array(a) - np.array(b))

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

        open_set = [(0, start)]
        came_from = {}
        g_score = {start: 0}

        while open_set:
            _, current = heapq.heappop(open_set)

            if current == goal:
                path = []
                while current in came_from:
                    path.append(current)
                    current = came_from[current]
                path = path[::-1]
                return path, compute_metrics(path, start_time=start_time)

            for neighbor in self.get_neighbors(current):
                g = g_score[current] + 1

                if neighbor not in g_score or g < g_score[neighbor]:
                    came_from[neighbor] = current
                    g_score[neighbor] = g
                    f = g + self.heuristic(neighbor, goal)
                    heapq.heappush(open_set, (f, neighbor))

        return None, compute_metrics(None, start_time=start_time)
    
    