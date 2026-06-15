# PPO algorithm
import torch
import torch.nn as nn
import torch.optim as optim
import numpy as np
from torch.distributions import Normal


# Environment :
## Drone Environment
class DroneEnv:

    def reset(self):
        state = np.zeros(20)
        return state

    def step(self, action):

        next_state = np.random.randn(20)
        collision = False
        done = np.random.rand() > 0.95
        info = {
            "prev_distance": np.random.rand(),
            "curr_distance": np.random.rand(),
            "stability": np.random.rand() * 0.1
        }

        return next_state, collision, done, info

    def set_difficulty(self, obstacle_count):
        # Mock function for curriculum learning
        self.obstacle_count = obstacle_count

## Wind Disturbance Simulation
def apply_wind(state):
    wind = np.random.normal(0, 0.02, size=3)
    state = state.copy()
    state[:3] += wind
    return state

# Algorithm
## Actor-Critic Neural Network
class ActorCritic(nn.Module):
    def __init__(self, state_dim, action_dim):
        super().__init__()

        # Actor network
        self.actor = nn.Sequential(
            nn.Linear(state_dim, 256),
            nn.ReLU(),
            nn.Linear(256, 256),
            nn.ReLU(),
        )

        self.mu = nn.Linear(256, action_dim)
        self.sigma = nn.Linear(256, action_dim)

        # Critic network
        self.critic = nn.Sequential(
            nn.Linear(state_dim, 256),
            nn.ReLU(),
            nn.Linear(256, 256),
            nn.ReLU(),
            nn.Linear(256, 1)
        )

    def forward(self, state):
        x = self.actor(state)
        mu = self.mu(x)
        return mu 

    def act(self, state):
        x = self.actor(state)

        mu = self.mu(x)
        sigma = torch.clamp(self.sigma(x), -20, 2).exp()

        dist = Normal(mu, sigma)
        action = dist.sample()
        log_prob = dist.log_prob(action).sum(axis=-1)

        return action, log_prob

    def evaluate(self, state, action):
        x = self.actor(state)
        mu = self.mu(x)
        sigma = torch.clamp(self.sigma(x), -20, 2).exp()
        dist = Normal(mu, sigma)
        log_prob = dist.log_prob(action).sum(axis=-1)
        entropy = dist.entropy().sum(axis=-1)
        value = self.critic(state)
        return log_prob, entropy, value

## PPO Agent
class PPOAgent:

    def __init__(self, state_dim, action_dim):

        self.gamma = 0.99
        self.eps_clip = 0.2
        self.lr = 3e-4
        self.K_epochs = 10
        self.entropy_coef = 0.01

        self.policy = ActorCritic(state_dim, action_dim)
        self.optimizer = optim.Adam(self.policy.parameters(), lr=self.lr)

        self.policy_old = ActorCritic(state_dim, action_dim)
        self.policy_old.load_state_dict(self.policy.state_dict())

        self.MseLoss = nn.MSELoss()

    def update(self, buffer):

        states = torch.tensor(buffer.states, dtype=torch.float32)
        actions = torch.tensor(buffer.actions, dtype=torch.float32)
        old_log_probs = torch.stack(buffer.logprobs)

        # Compute discounted rewards
        discounted_rewards = []
        G = 0
        rewards = buffer.rewards
        dones = buffer.dones
        for reward, done in zip(reversed(rewards), reversed(dones)):
            if done:
                G = 0
            G = reward + self.gamma * G
            discounted_rewards.insert(0, G)

        discounted_rewards = torch.tensor(discounted_rewards, dtype=torch.float32)

        for _ in range(self.K_epochs):

            log_probs, entropy, state_values = self.policy.evaluate(states, actions)

            ratios = torch.exp(log_probs - old_log_probs.detach())

            values = state_values.detach().squeeze()
            if isinstance(values, float):
              values = [values]
            else:
              values = values.tolist()
            advantages = compute_gae(rewards, values, dones)
            advantages = torch.tensor(advantages, dtype=torch.float32)

            surr1 = ratios * advantages
            surr2 = torch.clamp(ratios, 1-self.eps_clip, 1+self.eps_clip) * advantages

            loss = -torch.min(surr1, surr2) \
                   + 0.5*self.MseLoss(state_values.squeeze(), discounted_rewards) \
                   - self.entropy_coef * entropy

            self.optimizer.zero_grad()
            loss.mean().backward()
            self.optimizer.step()

        self.policy_old.load_state_dict(self.policy.state_dict())

## Action Clipping
def clip_action(action):

    thrust = np.clip(action[0], 0, 1)
    roll = np.clip(action[1], -1, 1)
    pitch = np.clip(action[2], -1, 1)
    yaw = np.clip(action[3], -1, 1)

    return np.array([thrust, roll, pitch, yaw])

## State Space Normalization
def normalize_state(state, state_mean, state_std):
    return (state - state_mean) / (state_std + 1e-8)


# Training :
## Generalized Advantage Estimation (GAE)
def compute_gae(rewards, values, dones, gamma=0.99, lam=0.95):
    advantages = []
    gae = 0
    values = np.append(np.array(values), 0)

    for step in reversed(range(len(rewards))):
        delta = rewards[step] + gamma * values[step+1] * (1 - dones[step]) - values[step]
        gae = delta + gamma * lam * (1 - dones[step]) * gae
        advantages.insert(0, gae)
    return np.array(advantages)

## RolloutBuffer
class RolloutBuffer:

    def __init__(self):
        self.states = []
        self.actions = []
        self.logprobs = []
        self.rewards = []
        self.dones = []

    def clear(self):
        self.states.clear()
        self.actions.clear()
        self.logprobs.clear()
        self.rewards.clear()
        self.dones.clear()

## Reward Function
def compute_reward(prev_distance, curr_distance, collision, stability_penalty):
    reward = 0
    # Goal progress reward
    reward += (prev_distance - curr_distance) * 10
    # Time penalty
    reward -= 0.01
    # Stability reward
    reward -= stability_penalty
    # Collision penalty
    if collision:
        reward -= 100
    return reward

## Curriculum Learning
def curriculum_stage(episode):
    if episode < 200:
        return 2
    elif episode < 500:
        return 5
    else:
        return 10

## Training Loop
def train(env, agent, max_episodes=1000):
    state_dim = 20
    mean = np.zeros(state_dim)
    std = np.ones(state_dim)
    buffer = RolloutBuffer()

    for episode in range(max_episodes):

        # Curriculum learning
        env.set_difficulty(curriculum_stage(episode))

        state = env.reset()
        done = False

        while not done:
            state = normalize_state(state, mean, std)
            state_tensor = torch.FloatTensor(state)

            action, log_prob = agent.policy_old.act(state_tensor)
            action = clip_action(action.detach().numpy())

            next_state, collision, done, info = env.step(action)
            next_state = apply_wind(next_state)

            reward = compute_reward(
                info["prev_distance"],
                info["curr_distance"],
                collision,
                info["stability"]
            )

            # Store in buffer
            buffer.states.append(state)
            buffer.actions.append(action)
            buffer.logprobs.append(log_prob.detach())
            buffer.rewards.append(reward)
            buffer.dones.append(done)

            state = next_state

        # Update PPO agent
        agent.update(buffer)
        buffer.clear()

        # Save model every 50 episodes
        if episode % 50 == 0:
            dummy = torch.randn(1, 20)
            traced = torch.jit.trace(agent.policy, dummy)
            traced.save("models/ppo_v1.pt")
        print("Episode:", episode)

## Main Execution
if __name__ == "__main__":
    env = DroneEnv()
    agent = PPOAgent(state_dim=20, action_dim=4)
    train(env, agent, max_episodes=200)
