# RRT (Rapidly-exploring Random Tree)
import time
import random
import numpy as np
import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(__file__)))
from utils.metrics import compute_metrics


class RRT:
    def __init__(self, grid, start, goal, max_iter=1000, step_size=1.0):
        self.grid = grid
        self.start = tuple(start)
        self.goal = tuple(goal)
        self.max_iter = max_iter
        self.step_size = step_size
        self.tree = {self.start: None}

    def distance(self, a, b):
        return np.linalg.norm(np.array(a) - np.array(b))

    def sample(self):
        return (random.randint(0, self.grid.shape[0]-1),
                random.randint(0, self.grid.shape[1]-1))

    def is_collision_free(self, point):
        x, y = int(point[0]), int(point[1])
        return self.grid[x][y] == 0

    def nearest(self, point):
        return min(self.tree.keys(), key=lambda n: self.distance(n, point))

    def steer(self, from_node, to_point):
        direction = np.array(to_point) - np.array(from_node)
        length = np.linalg.norm(direction)
        direction = direction / (length + 1e-8)
        new_point = np.array(from_node) + direction * self.step_size
        return tuple(np.round(new_point).astype(int))

    def plan(self):
        start_time = time.time()

        for _ in range(self.max_iter):
            rand = self.sample()
            nearest = self.nearest(rand)
            new = self.steer(nearest, rand)

            if not self.is_collision_free(new):
                continue

            self.tree[new] = nearest

            if self.distance(new, self.goal) < self.step_size:
                self.tree[self.goal] = new
                path = self.extract_path()
                return path, compute_metrics(path, start_time=start_time)

        return None, compute_metrics(None, start_time=start_time)

    def extract_path(self):
        path = []
        node = self.goal
        while node:
            path.append(node)
            node = self.tree[node]
        return path[::-1]