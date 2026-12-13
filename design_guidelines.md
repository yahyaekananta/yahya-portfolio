{
  "project": {
    "name": "Warung Pintar 3D World (Round 1)",
    "app_type": "3d_experience",
    "audience": "Recruiters viewing Yahya Ekananta portfolio",
    "scope_guardrails": {
      "round": "ROUND1",
      "preserve_existing": [
        "Existing homepage layout + styling",
        "Existing other worlds (do not modify their files)",
        "Shared modules in /src/worlds/_shared (reuse; do not change behavior unless required)"
      ],
      "no_backend": true,
      "no_external_models": "No GLTF/FBX; procedural geometry + generated CanvasTexture only",
      "no_3d_text": "All 3D text forbidden; any labels must be HTML overlay (English, centralized)",
      "no_invented_metrics": true,
      "tech": {
        "react": "19",
        "r3f": "9",
        "drei": "10",
        "three": "0.187"
      }
    }
  },

  "visual_personality": {
    "keywords": [
      "hand-made soft clay",
      "night diorama",
      "warm shop spill",
      "selective digital glow",
      "miniature logistics ecosystem",
      "premium portfolio craft"
    ],
    "do_not": [
      "Flat WebGL primitives look",
      "Hard-edged geometry (everything needs bevel/rounding)",
      "Neon rainbow / cyberpunk",
      "Blue glows or red alerts in 3D",
      "Any 3D typography"
    ]
  },

  "design_tokens": {
    "css_custom_properties": {
      "note": "These tokens are for the minimal HTML chrome overlay (Back/Pause/Debug). The 3D world palette is defined separately below and must be applied in Three materials/lights.",
      "tokens": {
        "--wp-ui-bg": "rgba(5, 7, 15, 0.55)",
        "--wp-ui-bg-solid": "#05070F",
        "--wp-ui-fg": "#F4F4F4",
        "--wp-ui-muted": "rgba(244, 244, 244, 0.72)",
        "--wp-ui-border": "rgba(255, 255, 255, 0.16)",
        "--wp-ui-ring": "rgba(255, 199, 39, 0.55)",
        "--wp-ui-accent": "#FFC727",
        "--wp-ui-accent-soft": "#FFD66B",
        "--wp-ui-danger": "#F28C28",
        "--wp-ui-radius-pill": "9999px",
        "--wp-ui-radius-card": "16px",
        "--wp-ui-shadow": "0 10px 30px rgba(0,0,0,0.35)",
        "--wp-ui-blur": "10px"
      }
    },
    "typography": {
      "fonts": {
        "ui_sans": {
          "family": "Figtree",
          "fallback": "system-ui, -apple-system, Segoe UI, sans-serif",
          "usage": "All overlay UI labels/buttons; keep consistent with existing site"
        },
        "ui_serif": {
          "family": "Newsreader",
          "fallback": "Georgia, Times New Roman, serif",
          "usage": "Avoid introducing new serif usage in this feature; keep chrome minimal"
        }
      },
      "scale": {
        "h1": "text-4xl sm:text-5xl lg:text-6xl (homepage only; do not add new H1 in world)",
        "h2": "text-base md:text-lg (overlay headings if any)",
        "body": "text-sm md:text-base",
        "small": "text-xs"
      }
    },
    "spacing": {
      "overlay_padding": "p-2.5 md:p-3",
      "overlay_gap": "gap-2",
      "safe_area": "Use env(safe-area-inset-*) padding for iOS notch"
    },
    "radii": {
      "pill": "rounded-full",
      "card": "rounded-2xl",
      "icon": "rounded-xl"
    }
  },

  "palette_and_lighting_binding": {
    "binding_note": "These values are authoritative from /tmp/warungpintar-brief.md and must be followed. Tune by eye but do not drift hue family.",
    "3d_palette": {
      "universe_bg": "#05070F",
      "platform": {
        "top": "#1F2433",
        "side": "#171B27",
        "rim": "#2A3042",
        "lanes": "#121522"
      },
      "kiosks": {
        "body": "#2A3044",
        "roof": "#232838",
        "trim": "#353C52",
        "counter_wood": "#7A5233"
      },
      "warehouses": {
        "body": "#2B3145",
        "roof": "#252B3D",
        "door_slats": "#5A4332",
        "door_glow": "#FFB347"
      },
      "brand_yellow": "#FFC727",
      "yellow_glow": "#FFD66B",
      "warm_shop_light": "#FFA94D",
      "lamp_light": "#FFE2A8",
      "low_stock_orange_only": "#F28C28",
      "awnings": {
        "teal_green": "#3F7F6B",
        "terracotta": "#A9483D",
        "deep_blue": "#2E5B86",
        "cream": "#E8DCC2"
      },
      "vehicles": {
        "van_main": "#CFC8BA",
        "van_lower_band": "#9C968B",
        "van_glass": "#1A2233",
        "tyre": "#23262E",
        "motorbike_body": "#2B2F3A",
        "motorbike_panels": "#DCD3C2"
      },
      "skin_clay": ["#E2AE84", "#D29A6C", "#C0865A", "#A56A42", "#7E4C2C"],
      "hair_grey": "#B9B4AC"
    },
    "glow_rules": {
      "yellow": "Digital/Warung Pintar elements only (route ribbon, phone signs, gauge, holograms). Use toneMapped={false} + emissive.",
      "amber": "Shop light spill only (windows, door glow, light pools).",
      "orange": "Low-stock gauge zone + low-stock blip ONLY.",
      "forbidden": ["Red alerts", "Blue glows", "Over-blooming the whole scene"]
    },
    "lighting_rig": {
      "environment_panels": [
        { "role": "cool_navy_overhead", "color": "#36406E", "intensity": 1.2 },
        { "role": "warm_amber_key_street_side", "color": "#FFB454", "intensity": 2.4 },
        { "role": "soft_yellow_rim_back_right", "color": "#FFD66B", "intensity": 0.9 },
        { "role": "cool_moon_fill_back_left", "color": "#7C8BC4", "intensity": 0.5 }
      ],
      "global_lights": [
        { "type": "directional", "role": "moon_key", "color": "#DDE3FF", "intensity": 0.8 },
        { "type": "hemisphere", "role": "low_fill", "skyColor": "#1B2236", "groundColor": "#05070F", "intensity": 0.35 }
      ],
      "light_pools": {
        "material": "radial gradient decal plane; AdditiveBlending; depthWrite=false; toneMapped=false",
        "opacity": "0.35–0.6",
        "motion": "slow breathing",
        "placements": [
          "in front of kiosks",
          "under lamps",
          "at warehouse doors",
          "below phone signs",
          "moving with headlights"
        ]
      },
      "point_lights_limit": "Max 6 pointLights for warm spill (shelves, doors, lamp, phone signs).",
      "postprocessing": {
        "composer": "@react-three/postprocessing EffectComposer",
        "effects": ["Bloom (selective)", "ToneMapping", "Vignette"],
        "bloom_note": "Tune luminanceThreshold so ONLY emissive digital elements bloom."
      }
    }
  },

  "scene_composition_and_camera": {
    "composition": {
      "macro": "Kampung street at night on a floating round platform.",
      "platform": {
        "shape": "thick domed disc with bevelled rim",
        "radius": 7.0,
        "thickness": 0.55,
        "surface_detail": "subtle concentric wavy grey contour lines in background (10–15% opacity, fade at edges)"
      },
      "layout": {
        "warung_row": "6 rounded kiosks in a front-left arc facing sidewalk",
        "sidewalk": "raised warm-grey clay path with bevelled curb; benches + street lamps",
        "service_lane": "recessed road behind kiosks for vans",
        "supply_sources": "3 sources at back: GROSIR kiosk, GUDANG (WP warehouse), DEPOT (brand warehouse)"
      },
      "hero_shapes_to_match_images": [
        "dark navy pillowy kiosks",
        "scalloped stripe awnings (cream + teal/terracotta/deep blue)",
        "gabled warehouses with warm door glow",
        "cream vans",
        "large faceless clay figures (peci/aprons + helmets)",
        "glowing yellow route ribbons + phone signs"
      ]
    },
    "camera": {
      "default": {
        "type": "PerspectiveCamera",
        "fov": 32,
        "pose_name": "overview",
        "goal": "Match warungpintar-1.png as closely as possible (isometric-ish, readable whole diorama)."
      },
      "controls": {
        "component": "OrbitControls",
        "limits": "Constrain azimuth/polar/zoom to keep composition consistent; no extreme top-down or ground-level."
      },
      "motion": {
        "idle": "gentle auto-drift (very subtle)",
        "pose_system": "Named camera poses prepared for Round2: overview, street, order, sources, route, delivery, myPart (implement scaffolding now)."
      }
    }
  },

  "materials_and_geometry": {
    "clay_material": {
      "source": "Reuse /src/worlds/_shared/materials/clay.js",
      "requirements": [
        "Procedural CanvasTexture for roughness + bump",
        "MeshPhysicalMaterial with sheen for dark navy surfaces",
        "Fabric variants for awnings/sarongs",
        "Everything matte-soft; avoid plastic gloss"
      ]
    },
    "geometry_rules": {
      "bevel_everything": "All large forms must have bevelled edges (ExtrudeGeometry bevel options / roundedBlock).",
      "instancing": "Use instancing for repeated props (goods/crates).",
      "no_text_meshes": "No TextGeometry, no decals with letters."
    }
  },

  "ui_chrome_overlay": {
    "principle": "Minimal chrome only: Back + Pause (and optional Debug). Must not compete with diorama.",
    "layout": {
      "container": "fixed inset-x-0 top-0 z-[70] pointer-events-none",
      "inner": "flex items-center justify-between px-[max(12px,env(safe-area-inset-left))] pr-[max(12px,env(safe-area-inset-right))] pt-[max(12px,env(safe-area-inset-top))]",
      "controls_group": "pointer-events-auto flex items-center gap-2"
    },
    "components": {
      "back_button": {
        "component": "shadcn Button",
        "variant": "secondary (custom classes)",
        "shape": "pill",
        "classes": "rounded-full bg-[var(--wp-ui-bg)] backdrop-blur-[var(--wp-ui-blur)] border border-[var(--wp-ui-border)] text-[var(--wp-ui-fg)] hover:bg-[rgba(5,7,15,0.7)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--wp-ui-ring)] shadow-[var(--wp-ui-shadow)]",
        "icon": "lucide-react ArrowLeft",
        "data_testid": "warungpintar-world-back-button"
      },
      "pause_toggle": {
        "component": "shadcn Toggle or Button",
        "behavior": "Pauses simulation + subtle UI state change",
        "classes": "rounded-full bg-[var(--wp-ui-bg)] backdrop-blur-[var(--wp-ui-blur)] border border-[var(--wp-ui-border)] text-[var(--wp-ui-fg)] hover:bg-[rgba(5,7,15,0.7)] focus-visible:ring-2 focus-visible:ring-[var(--wp-ui-ring)]",
        "data_testid": "warungpintar-world-pause-toggle"
      },
      "debug_menu_optional": {
        "component": "shadcn DropdownMenu",
        "items": ["Toggle helpers", "Cycle camera pose", "Show sim state"],
        "note": "Keep hidden behind a small icon button; Round1 requires debug tools ready for Round2.",
        "data_testid": "warungpintar-world-debug-menu"
      }
    },
    "loading_and_error": {
      "loading_poster": {
        "style": "full-viewport fixed overlay using existing .world-fallback; show a still poster image or subtle skeleton shimmer",
        "copy": "English only; short: 'Loading Warung Pintar world…'",
        "data_testid": "warungpintar-world-loading"
      },
      "safe_failure": {
        "style": "If WebGL fails: show static poster + Back button; no new product scope",
        "data_testid": "warungpintar-world-error"
      }
    }
  },

  "motion_and_microinteractions": {
    "ui": {
      "hover": "Buttons: background opacity shift only (no transform).",
      "press": "active:opacity-90; optional active:scale-[0.98] ONLY on UI buttons (not global).",
      "focus": "Visible ring using --wp-ui-ring.",
      "reduced_motion": "Respect prefers-reduced-motion: disable breathing light pools + UI entrance fades."
    },
    "3d": {
      "breathing": "Light pools + subtle emissive pulse on phone signs (slow, not distracting).",
      "camera": "Pose transitions eased (cubic) ~700–1200ms.",
      "simulation": "Continuous deterministic sale-stock-order-routing-delivery loop; motion should read as calm choreography, not chaos."
    }
  },

  "accessibility": {
    "keyboard": "Back/Pause/Debug must be keyboard reachable; focus-visible styles required.",
    "contrast": "Overlay text must meet WCAG AA against translucent dark bg.",
    "aria": {
      "back": "aria-label='Back to companies'",
      "pause": "aria-pressed reflects paused state"
    }
  },

  "component_path": {
    "shadcn_primary": {
      "button": "/app/frontend/src/components/ui/button.jsx",
      "toggle": "/app/frontend/src/components/ui/toggle.jsx",
      "dropdown_menu": "/app/frontend/src/components/ui/dropdown-menu.jsx",
      "tooltip": "/app/frontend/src/components/ui/tooltip.jsx",
      "sonner": "/app/frontend/src/components/ui/sonner.jsx"
    },
    "existing_css": {
      "app_css": "/app/frontend/src/App.css",
      "index_css": "/app/frontend/src/index.css"
    }
  },

  "image_urls": {
    "authoritative_references": [
      {
        "category": "clay-diorama-reference",
        "description": "Primary overview composition reference (match closely)",
        "url": "https://customer-assets-lxgj4vgw.emergentagent.net/job_hero-portfolio-19--92kqfcs1/artifacts/7af6bbc48203045f_warungpintar-1.png"
      },
      {
        "category": "clay-diorama-reference",
        "description": "Warehouse + flow panel reference (match glow restraint + matte clay)",
        "url": "https://customer-assets-lxgj4vgw.emergentagent.net/job_hero-portfolio-19--92kqfcs1/artifacts/2f0acc2a9480870b_warungpintar-2.png"
      },
      {
        "category": "clay-diorama-reference",
        "description": "Kiosk row + characters + van reference (match awnings + warm spill)",
        "url": "https://customer-assets-lxgj4vgw.emergentagent.net/job_hero-portfolio-19--92kqfcs1/artifacts/2832db5cd35b5a88_warungpintar-3.png"
      }
    ],
    "loading_poster": [
      {
        "category": "loading",
        "description": "Use one of the authoritative references as a blurred poster background (no new art required).",
        "url": "https://customer-assets-lxgj4vgw.emergentagent.net/job_hero-portfolio-19--92kqfcs1/artifacts/7af6bbc48203045f_warungpintar-1.png"
      }
    ]
  },

  "instructions_to_main_agent": {
    "routing_and_entry": [
      "On homepage section 'Companies I've helped shape', make the Warung Pintar container clickable and lazy-load route /world/warungpintar.",
      "Do not change other world routes/files.",
      "Provide a fixed overlay Back button that returns to /#companies (or equivalent anchor) and restores scroll position if already implemented elsewhere."
    ],
    "implementation_priorities": [
      "Match the three reference images closely: kiosk proportions, awning stripes/scallops, warehouse gables, cream vans, faceless chunky figures.",
      "Implement binding palette + lighting rig from brief; keep bloom selective.",
      "Keep chrome minimal: Back + Pause; Debug hidden.",
      "Ensure deterministic simulation loop and pooling; no per-frame allocations.",
      "All interactive elements must include data-testid (kebab-case)."
    ],
    "js_only_note": "Project uses .js (not .tsx). Any scaffolds/components should be written in React .js with named exports for components and default exports for pages.",
    "testing_hooks": [
      "Add data-testid to: world canvas container, back button, pause toggle, debug menu trigger, loading overlay, error overlay.",
      "Use stable IDs based on role, not appearance."
    ]
  },

  "general_ui_ux_design_guidelines_appendix": "<General UI UX Design Guidelines>  \n    - You must **not** apply universal transition. Eg: `transition: all`. This results in breaking transforms. Always add transitions for specific interactive elements like button, input excluding transforms\n    - You must **not** center align the app container, ie do not add `.App { text-align: center; }` in the css file. This disrupts the human natural reading flow of text\n   - NEVER: use AI assistant Emoji characters like`🤖🧠💭💡🔮🎯📚🎭🎬🎪🎉🎊🎁🎀🎂🍰🎈🎨🎰💰💵💳🏦💎🪙💸🤑📊📈📉💹🔢🏆🥇 etc for icons. Always use **FontAwesome cdn** or **lucid-react** library already installed in the package.json\n\n **GRADIENT RESTRICTION RULE**\nNEVER use dark/saturated gradient combos (e.g., purple/pink) on any UI element.  Prohibited gradients: blue-500 to purple 600, purple 500 to pink-500, green-500 to blue-500, red to pink etc\nNEVER use dark gradients for logo, testimonial, footer etc\nNEVER let gradients cover more than 20% of the viewport.\nNEVER apply gradients to text-heavy content or reading areas.\nNEVER use gradients on small UI elements (<100px width).\nNEVER stack multiple gradient layers in the same viewport.\n\n**ENFORCEMENT RULE:**\n    • Id gradient area exceeds 20% of viewport OR affects readability, **THEN** use solid colors\n\n**How and where to use:**\n   • Section backgrounds (not content backgrounds)\n   • Hero section header content. Eg: dark to light to dark color\n   • Decorative overlays and accent elements only\n   • Hero section with 2-3 mild color\n   • Gradients creation can be done for any angle say horizontal, vertical or diagonal\n\n- For AI chat, voice application, **do not use purple color. Use color like light green, ocean blue, peach orange etc**\n\n</Font Guidelines>\n\n- Every interaction needs micro-animations - hover states, transitions, parallax effects, and entrance animations. Static = dead. \n   \n- Use 2-3x more spacing than feels comfortable. Cramped designs look cheap.\n\n- Subtle grain textures, noise overlays, custom cursors, selection states, and loading animations: separates good from extraordinary.\n   \n- Before generating UI, infer the visual style from the problem statement (palette, contrast, mood, motion) and immediately instantiate it by setting global design tokens (primary, secondary/accent, background, foreground, ring, state colors), rather than relying on any library defaults. Don't make the background dark as a default step, always understand problem first and define colors accordingly\n    Eg: - if it implies playful/energetic, choose a colorful scheme\n           - if it implies monochrome/minimal, choose a black–white/neutral scheme\n\n**Component Reuse:**\n\t- Prioritize using pre-existing components from src/components/ui when applicable\n\t- Create new components that match the style and conventions of existing components when needed\n\t- Examine existing components to understand the project's component patterns before creating new ones\n\n**IMPORTANT**: Do not use HTML based component like dropdown, calendar, toast etc. You **MUST** always use `/app/frontend/src/components/ui/ ` only as a primary components as these are modern and stylish component\n\n**Best Practices:**\n\t- Use Shadcn/UI as the primary component library for consistency and accessibility\n\t- Import path: ./components/[component-name]\n\n**Export Conventions:**\n\t- Components MUST use named exports (export const ComponentName = ...)\n\t- Pages MUST use default exports (export default function PageName() {...})\n\n**Toasts:**\n  - Use `sonner` for toasts\"\n  - Sonner component are located in `/app/src/components/ui/sonner.tsx`\n\nUse 2–4 color gradients, subtle textures/noise overlays, or CSS-based noise to avoid flat visuals.\n</General UI UX Design Guidelines>"
}
