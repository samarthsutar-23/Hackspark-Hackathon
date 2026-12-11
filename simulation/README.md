# Simulation Workspace

This directory is reserved for queue traffic, arrival-rate, and service-time simulation scripts used to test queue behavior and generate training/validation datasets for `ml-service`.

## Planned Structure

```
simulation/
├── scenarios/     # Configurable arrival & counter load scenarios
├── generators/    # Synthetic event & queue stream generators
└── README.md
```

> Note: Initialized as an empty module ready for simulation scripts once core queue models are defined.
