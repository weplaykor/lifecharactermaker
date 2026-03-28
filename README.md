# Life RPG Career Tree

A static browser app for exploring how childhood roots, later training, and missing foundations shape a real-life career skill tree.

Let's build this together. Ideas, issues, and pull requests are welcome.

## Run

1. `npm run dev`
2. Open `http://localhost:4173`

You can also open [index.html](/Users/hoony33/Desktop/5%20사업/Interactive%20Node-style%20Career%20Skill%20Tree/index.html) directly, but the local server is safer for module loading.

## Model

- `Record lived history` stores the node at its native age band.
- `Learn as catch-up` stores newly selected nodes at the chosen later age band when applicable.
- Earlier age bands grant larger permanent stat gains.
- Missing prerequisites block downstream nodes until the root is restored.
