# Operational Gateway Innovation Center

**Código:** `SBB-435345` · **Arquitecto:** AS131

Permite integrar la red interna del banco con la red externa del centro de innovación.

## Estructura

```text
.
├── source/
│   └── design.archimate
├── thumbnails/
│   └── .gitkeep
├── manifest.json
└── README.md
```

`source/design.archimate` es el modelo ArchiMate editable. `manifest.json` contiene los metadatos e inventario del SBB.

## Primeros pasos

- Edita `source/design.archimate` con una herramienta compatible con ArchiMate.

- Al subir cambios a `master`, GitHub Actions procesa las vistas, publica sus miniaturas y actualiza `manifest.json`.

- Al integrar un PR aprobado de una rama `D-NNNNN` en `master`, GitHub Actions registra el PlanId, el tag, el PR y el checksum en `manifest.json` y publica el modelo en GitHub Releases. Las versiones son secuenciales y simples: `v1`, `v2`, `v3`…; cada release aprobado incrementa el número, sin distinguir cambios `feat`, `fix` o breaking. El primer tag es `v1`; `manifest.json` conserva además su número secuencial de historial. Los tags son inmutables: el workflow comprueba que el nuevo tag no exista y falla en vez de reemplazarlo; el push nunca usa `--force`.
- El release workflow no publica si el PR no tiene una aprobación de otra persona sobre su commit final. La aprobación por sí sola tampoco publica: el PR debe integrarse en `master`.

- Las vistas vacías se registran sin imagen; si el modelo no contiene vistas, las miniaturas existentes se conservan.

`manifest.json` nunca se edita, este archivo se genera y actualizad de manera automatica con GitHub.
