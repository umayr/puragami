# Native printing handoff

User selected optional **native Bambu and PrusaSlicer 3MF** in addition to portable geometry, use locally saved templates instead of guessing machine/process/filament settings. Include Prusa bed presets, and multi-filament plate grouping with explicit colour-to-slot mapping. No printer connection or automatic slicing. Template-based export avoids bundling fragile profiles; keep portable 3MF as the interoperable default.

## Implementation sequence
1. Capture non-sensitive native format fixtures and read corresponding upstream serializers. Installed Bambu CLI accepts vendor profile loads and produced scratch reference 3MF; Prusa macOS release being fetched in scratch only. Never use/inspect personal projects. Extract only global settings; do not copy source models, thumbnails, custom layer sequences, printer credentials or toolpaths. Remove Prusa executable post-processing hooks; recommend trusted templates.
2. Extend the existing packer without changing saved project schema except adding known printer preset IDs. Export-only settings select colour, mixed, assembly row or height band; native mixing requires explicit one-to-one assignments for used palette colours. Warn about purge/keep-out areas. Portable geometry and STL remain default/unchanged. Native export derives validated dimensions and uses a conservative rectangle + configured keep-outs/margins, one native project per packed plate. Optional local template is not persisted/uploaded.
3. Verify Bambu/Prusa import with scratch settings and no hardware actions; verify browser/template/packing/manifest/preview regressions. Record any native format limit.

## Sources
- BambuStudio src/libslic3r/Format/bbs_3mf.cpp and Bambu Studio native CLI reference archive.
- PrusaSlicer version_2.9.7 src/libslic3r/Format/3mf.cpp.
- Manufacturer product pages for Prusa MINI+, MK4S and CORE One volumes.

## Observations
- Bambu global settings: Metadata/project_settings.config (JSON), object data Metadata/model_settings.config (XML), vendor version metadata, model+build entries. Our original reference uses Production extension linked components.
- Prusa global settings: Metadata/Slic3r_PE.config (INI-style), object metadata Metadata/Slic3r_PE_model.config (XML), slic3rpe:Version3mf metadata; volume ranges map local triangle IDs.
- Official macOS Prusa archive is DMG, ZIP was Windows. Checked release digest/embedded app signature and executed from read-only scratch mount, without installing.
- Prototype confirmed inline part mesh metadata works in Bambu: CLI export with arrangement disabled retained settings and slot IDs 1/2. Prusa config inside 3MF requires semicolon-prefixed G-code-style lines (plain INI silently fell back to defaults); fixed serializer and verified an MMU-style two-tool fixture. No personal templates inspected or copied.
- Implemented portable default, browser-local native template imports, explicit slot mapping, grouping, plate preview, right-edge reserve, single downloads and full ZIP. Independent packing review found an empty shelf could skip a usable area above a keep-out; fixed and added a regression.
- Initial unit command hit a tooling timeout while the host paused; rerun passed. Final unit suite 40 tests, Vite build passes with existing Three.js advisory. Both full production browser runs passed all 66 checks, including the added Prusa browser workflow and the keep-out fix in the final run. Unmounted the scratch Prusa DMG; no software installed globally. No physical print.
