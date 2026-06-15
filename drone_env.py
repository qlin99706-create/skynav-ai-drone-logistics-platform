import airsim
import numpy as np
import random


class DroneEnv:
    def __init__(self):
        self.client = airsim.MultirotorClient()
        self.client.confirmConnection()
        self.client.enableApiControl(True)
        self.client.armDisarm(True)

        # Scenario information
        self.scenario_id = "SCN-URB"
        self.scenario_name = "AirSim Urban Environment"

        # Wind settings for T5
        self.enable_wind = True
        self.wind_strength = 0.5
        self.wind = np.array([0.0, 0.0, 0.0], dtype=np.float32)

        # Target position
        self.target = np.array([30.0, 0.0, -4.0])

        # Episode tracking
        self.previous_distance = None
        self.current_step = 0
        self.max_steps = 500

        # Boundary limits
        self.x_limit = 80.0
        self.y_limit = 80.0
        self.z_min = -12.0   # too high
        self.z_max = -2.0    # too low / too close to ground

        # Goal success threshold
        self.goal_threshold = 3.0

        # Action limits
        self.max_velocity = 6.0

        # Step duration
        self.step_duration = 0.5

        self.last_collision = False

    def reset(self):
        """
        Reset AirSim environment and start a new episode.
        Returns the initial state.
        """

        print("Resetting environment...")

        self.client.reset()
        self.client.enableApiControl(True)
        self.client.armDisarm(True)

        # Take off and move to stable starting altitude
        self.client.takeoffAsync().join()
        self.client.moveToPositionAsync(0, 0, -5, 2).join()

        # Random target
        self.target = np.array([
            random.uniform(20.0, 45.0),
            random.uniform(-2.0, 2.0),
            random.uniform(-4.5, -3.5)
        ])

        self.previous_distance = self.get_distance_to_target()
        self.current_step = 0

        self.last_collision = False

        if self.enable_wind:
            self.wind = np.array([
                random.uniform(-self.wind_strength, self.wind_strength),  # x wind
                random.uniform(-self.wind_strength, self.wind_strength),  # y wind
                random.uniform(-0.2, 0.2)                                 # z wind, keep weaker
            ], dtype=np.float32)

            print("Wind applied:", self.wind)
        else:
            self.wind = np.array([0.0, 0.0, 0.0], dtype=np.float32)

        return self.get_state()

    def get_state(self):
        state = self.client.getMultirotorState()
        collision_info = self.client.simGetCollisionInfo()

        pos = state.kinematics_estimated.position
        vel = state.kinematics_estimated.linear_velocity
        orientation = state.kinematics_estimated.orientation
        angular_vel = state.kinematics_estimated.angular_velocity

        # AirSim returns radians
        roll, pitch, yaw = airsim.to_eularian_angles(orientation)

        position = np.array([
            pos.x_val,
            pos.y_val,
            pos.z_val
        ], dtype=np.float32)

        linear_velocity = np.array([
            vel.x_val,
            vel.y_val,
            vel.z_val
        ], dtype=np.float32)

        orientation_values = np.array([
            roll,
            pitch,
            yaw
        ], dtype=np.float32)

        angular_velocity = np.array([
            angular_vel.x_val,
            angular_vel.y_val,
            angular_vel.z_val
        ], dtype=np.float32)

        goal_delta = self.target - position

        nearest_obstacle_distance = np.array([
            np.linalg.norm(goal_delta)
        ], dtype=np.float32)

        wind = self.wind.astype(np.float32)

        collision = np.array([
            1.0 if self.last_collision else 0.0
        ], dtype=np.float32)

        return np.concatenate([
            position,
            linear_velocity,
            orientation_values,
            angular_velocity,
            nearest_obstacle_distance,
            goal_delta,
            wind,
            collision
        ])

    def get_position(self):
        """
        Return current drone position as numpy array.
        """

        state = self.client.getMultirotorState()
        pos = state.kinematics_estimated.position

        return np.array([
            pos.x_val,
            pos.y_val,
            pos.z_val
        ])

    def get_distance_to_target(self):
        """
        Return Euclidean distance between drone and target.
        """

        position = self.get_position()
        return np.linalg.norm(position - self.target)

    def get_goal_delta(self):
        """
        Return vector from drone position to target.
        """

        position = self.get_position()
        return self.target - position

    def is_out_of_bounds(self):
        """
        Check if drone has left the safe training area.
        """

        position = self.get_position()

        x = position[0]
        y = position[1]
        z = position[2]

        if abs(x) > self.x_limit:
            return True

        if abs(y) > self.y_limit:
            return True

        if z < self.z_min or z > self.z_max:
            return True

        return False

    def has_collision(self):
        """
        Check AirSim collision flag.
        """

        collision_info = self.client.simGetCollisionInfo()
        return collision_info.has_collided

    def clip_action(self, action):
        """
        Limit action values so PPO/manual test cannot send unsafe velocities.
        """

        action = np.array(action, dtype=float)

        action = np.clip(
            action,
            -self.max_velocity,
            self.max_velocity
        )

        return action

    def step(self, action):


        self.current_step += 1

        action = self.clip_action(action)

        vx = float(action[0])
        vy = float(action[1])
        vz = float(action[2])

        # Apply wind disturbance
        if self.enable_wind:
            vx += float(self.wind[0])
            vy += float(self.wind[1])
            vz += float(self.wind[2])

        # Move in small chunks so collision can be detected quickly
        elapsed = 0.0
        check_dt = 0.05
        collision = False

        while elapsed < self.step_duration:
            self.client.moveByVelocityAsync(
                vx,
                vy,
                vz,
                duration=check_dt
            ).join()

            if self.has_collision():
                collision = True
                self.last_collision = True
                print("Collision!")
                break

            elapsed += check_dt

        # Keep collision=True if it was detected inside the movement loop
        collision = collision or self.has_collision()
        self.last_collision = bool(collision)
    
        next_state = self.get_state()

        distance = self.get_distance_to_target()
        out_of_bounds = self.is_out_of_bounds()

        reward = 0.0
        done = False

        # Reward improvement toward target
        distance_improvement = self.previous_distance - distance
        reward += distance_improvement

        # Small time penalty to encourage efficient path
        reward -= 0.01

        # Success condition
        if distance < self.goal_threshold:
            reward += 100.0
            done = True
            print("Target reached!")

        # Collision condition
        if collision:
            reward -= 100.0
            done = True
            print("Collision!")

        # Boundary condition
        if out_of_bounds:
            reward -= 50.0
            done = True
            print("Out of bounds!")

        # Max step condition
        if self.current_step >= self.max_steps:
            done = True
            print("Max steps reached!")

        self.previous_distance = distance

        return next_state, reward, done