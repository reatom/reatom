#version 300 es
precision highp float;

layout(location = 0) out vec4 paint;
layout(location = 1) out vec2 elevation;
uniform sampler2D skin;
uniform vec2 sliders;
uniform float levels[11];
uniform vec2 pressed;
uniform float pressure;
uniform float playing;
uniform float height;

vec3 sampleSkin(vec2 p) {
  return textureLod(skin, p / vec2(textureSize(skin,0)), 0.).rgb;
}

// Restore the fine outlines on the keycaps before applying their finish.
vec3 keyPaint(vec2 p) {
  vec2 d = vec2(1.35,0.);
  vec3 center = sampleSkin(p);
  vec3 blur = .25 * (sampleSkin(p + d) + sampleSkin(p - d)
                    + sampleSkin(p + d.yx) + sampleSkin(p - d.yx));
  return center + .52 * (center - blur);
}

float label(vec2 local, float index, float row) {
  float layoutRow = height > 1560. ? row + 3. : row;
  vec2 texel = vec2(128. + 96. * index, 320. + layoutRow * 64.) + local;
  return textureLod(skin, texel / vec2(textureSize(skin,0)), 0.).a;
}

float darkInk(vec3 metal) {
  return 1. - smoothstep(.16, .37, dot(metal, vec3(.3,.55,.15)));
}

// Signed distance to a rounded rectangle. All three axes use design pixels.
float box(vec2 p, vec2 halfSize, float radius) {
  vec2 q = abs(p) - halfSize + radius;
  return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - radius;
}

float falloff(vec2 d) {
  return exp(-dot(d,d));
}

// A rolled rim stands above both the panel and the chassis between panels.
float plate(float d) {
  return 4. + 5. * smoothstep(-1., 6., -d) + 5. * falloff(vec2((d + 6.) / 5., 0.));
}

void main() {
  vec2 p = gl_FragCoord.xy;
  vec2 texel = p;
  if (p.y > 1356.) {
    if (p.y >= height - 36.) texel.y -= height - 1500.;
    else texel.y = 1356. + (p.y - 1356.) * 108. / (height - 1392.);
  }

  vec3 metal = sampleSkin(texel);
  float z = 4.;
  float gold = 0.;
  float lettering = 0.;
  float slider = -1.;
  vec2 handle, halfSize;
  float radius;

  if (p.y < 800.) {
    vec2 screen = p - vec2(639., 425.);
    float glass = box(screen, vec2(575.,329.), 14.);
    z = plate(box(screen, vec2(619.,369.), 23.));
    z += 5. * falloff(vec2((glass - 9.) / 6., 0.));
    z = mix(1., z, smoothstep(-1., 6., glass));
    gold = 1. - smoothstep(10.,19.,glass);
    // A clean vector inlay replaces the lettering baked into the header.
    if (p.y > 13. && p.y < 53. && (p.x < 212. || p.x > 1144.)) {
      float left = smoothstep(21.,26.,p.x) * (1. - smoothstep(202.,212.,p.x));
      float right = smoothstep(1145.,1152.,p.x) * (1. - smoothstep(1252.,1257.,p.x));
      float fade = smoothstep(13.,17.,p.y) * (1. - smoothstep(49.,53.,p.y));
      vec3 panel = sampleSkin(vec2(left > 0. ? 209. : 1135.,p.y));
      metal = mix(metal,panel,fade * (left + right));
      vec4 mark = textureLod(skin,vec2(p.x,p.y + 1487.) / vec2(textureSize(skin,0)),0.);
      metal = mix(metal,mark.rgb,mark.a);
      z += mark.a * (.85 + 2. * smoothstep(.13,.96,mark.r));
    }
  } else if (p.y < 903.) {
    z = plate(box(p - vec2(639.,850.), vec2(618.,44.), 20.));
    // The moving handle is sampled separately from the photographed rail.
    if (p.x < 436. && p.y > 830. && p.y < 887.) {
      vec3 clean = sampleSkin(vec2(p.x, 834.5));
      float mask = smoothstep(830., 836., p.y) * (1. - smoothstep(869., 887., p.y));
      mask *= smoothstep(38., 52., p.x) * (1. - smoothstep(405., 436., p.x));
      float stepIndex = max(0., round((p.x - 77.5) / 23.36));
      float tick = abs(p.x - 77.5 - stepIndex * 23.36);
      bool major = mod(stepIndex, 6.) == 0.;
      float mark = smoothstep(major ? 1.1 : .8, 2., tick);
      float end = major ? 8.5 : 6.;
      clean *= mix(.13 + .87 * mark, 1., smoothstep(end - 1., end, abs(p.y - 875.)));
      metal = mix(metal, clean, mask);
    }
    float slot = box(p - vec2(638., 852.), vec2(584., 7.), 7.);
    metal = mix(metal, vec3(.014, .012, .023), 1. - smoothstep(-1., 1., slot));
    z -= 7. * (1. - smoothstep(-1.,4.,slot));
    handle = p - vec2(228. + 820. * sliders.x, 852.);
    slider = 0.;
    halfSize = vec2(175., 15.5);
    radius = 15.5;
    if (abs(p.y - 823.) < 11. && abs(p.x - 639.) < 84.) z += 1.8 * darkInk(metal);
  } else if (p.y < 1047.) {
    if (p.x < 707.) {
      float key = clamp(floor((p.x - 30.) / 134.5), 0., 4.);
      vec2 local = p - vec2(97. + key * 134.5, 974.5);
      float cap = box(local, vec2(61.,55.5), 15.);
      float travel = key == pressed.x ? pressure : 0.;
      if (key == 1.) travel = max(travel, .2 * playing);
      z = plate(box(p - vec2(361.,975.), vec2(344.,69.), 13.));
      z -= 4. * (1. - smoothstep(1.,6.,cap));
      if (cap < 0.) {
        float crown = 2.8 * (1. - dot(local,local) / 6700.);
        float lip = exp(-cap * cap / 34.);
        // A single smooth hollow peaks a quarter of the way down the key.
        // Squaring the profile brings its slope to zero at every rim.
        vec2 unit = local / vec2(61.,55.5);
        vec2 arch = 1. - unit * unit;
        float dip = arch.x * arch.y * (1. - unit.y) * (1. - unit.y) / 1.6875;
        dip *= dip;
        float face = 20. + crown - 6. * lip - 4.5 * dip;
        // The skips rock outward. Play pivots at the top and stays lightly
        // latched. Pause and Stop descend squarely on different springs.
        float side = key == 0. ? -1. : key == 4. ? 1. : 0.;
        float depth = side != 0. ? 10. + side * unit.x * 4.
                    : key == 1. ? 11. + 4. * unit.y : key == 2. ? 8. : 13.;
        vec2 stroke = travel * vec2(side * 3., key == 1. || key == 3. ? 6. : 3.);
        face -= travel * depth;
        z = mix(z, face, smoothstep(0., 2.5, -cap));
        // Center the double arrows within the moving face, leaving the socket fixed.
        float shift = key == 0. ? 8.5 : key == 4. ? -6. : 0.;
        vec2 bend = vec2(-.016 * local.x, 1.5) * dip;
        vec2 offset = (vec2(shift,-.45) + stroke) * smoothstep(2.,19.,-cap);
        if (key == 1.) offset += vec2(.11 * local.x,-2.) * smoothstep(8.,18.,-cap);
        metal = keyPaint(texel - offset - bend);
        if (key == 1.) {
          // Opposing studio reflections on a radially brushed silver face.
          float radius = length(local - stroke);
          vec2 radial = (local - stroke) / max(radius,1.);
          float stripe = dot(radial,vec2(.55,.835));
          float glint = exp(-12. * stripe * stripe);
          vec3 spun = mix(vec3(.34,.45,.61),vec3(.83,.88,.94),1. - stripe * stripe);
          spun += vec3(.24,.2,.14) * glint + .021 * sin(2.4 * radius);
          spun += vec3(.39,.36,.33) * pow(abs(stripe),22.);
          // Keep the triangle and its fine outline in the original paint.
          vec2 mark = local - offset - bend;
          float outline = max(-25.5 - mark.x,abs(mark.y + 1.5) - .57 * (31. - mark.x));
          float finish = smoothstep(4.,12.,-cap) * smoothstep(-1.5,.5,outline);
          finish *= smoothstep(.18,.44,metal.r);
          metal = mix(metal,spun,.94 * finish);
        }
        metal *= 1. - .15 * dip;

        // The graphite is painted directly on the curved face.
        float graphite = (1. - smoothstep(.05,.18,metal.b)) * (1. - lip);
        metal = mix(metal, vec3(.13,.135,.15), graphite);
        float rim = 1. - smoothstep(0.,20.,-cap);
        metal *= 1. - travel * (.24 + .63 * rim);
      }
      // Remove the green cast baked into the previous key and its socket.
      if (key == 0.) metal.g = min(metal.g, .5 * (metal.r + metal.b));
    } else {
      z = plate(box(p - vec2(981.,974.), vec2(270.,56.), 16.));
      float well = box(p - vec2(982.,974.), vec2(243.,29.), 16.);
      z += 3. * falloff(vec2(well / 4.,0.)) - 4. * smoothstep(0.,9.,-well);
      z -= 4. * smoothstep(-3.,1.,-box(p - vec2(982.,974.),vec2(208.,6.),6.));
      gold = 1. - smoothstep(-2.,4.,well);
      if (abs(p.x - 1069.) < 52. && abs(p.y - 974.) < 22.) {
        vec3 channel = sampleSkin(vec2(320. + (p.x - 1069.) * .35, p.y - 752.));
        metal = mix(metal, channel, 1. - smoothstep(32., 52., abs(p.x - 1069.)));
      }
      handle = p - vec2(802. + 359. * sliders.y, 974.);
      slider = 1.;
      halfSize = vec2(29., 17.);
      radius = 8.;
      if ((abs(p.y - 930.) < 10. && abs(p.x - 982.) < 44.) ||
          (abs(p.y - 1016.) < 10. && abs(abs(p.x - 982.) - 223.) < 18.)) {
        z += 1.8 * darkInk(metal);
      }
    }
  } else if (p.y < 1325.) {
    z = plate(box(p - vec2(639.,1185.), vec2(618.,131.), 20.));
    bool compact = height > 1560.;
    float halfTravel = compact ? 73. : 77.;
    int index = p.x < 224. ? 0 : min(10, 1 + int((p.x - 224.) / 102.));
    float center = index == 0 ? 78. : 275. + 102. * float(index - 1);
    vec2 fader = p - vec2(center,1106. + halfTravel);
    if (p.y >= 1078. && p.y < 1311. && p.x > 30. && p.x < 1248.) {
      // The reflected bands lean across the plate. Keep the machined slots
      // and scale markings vertical and independent of that reflection.
      float sweep = (p.y - 1080.) * smoothstep(42.,300.,p.x) * (1. - smoothstep(950.,1236.,p.x));
      vec3 panel = sampleSkin(vec2(p.x - .37 * sweep, 1079. - (p.y - 1080.) * .065));
      panel = mix(panel, vec3(1.,.84,.58), .86 * falloff((p-vec2(155.,1340.))/vec2(288.,165.)));
      panel = mix(panel, vec3(1.,.96,.97), .77 * falloff((p-vec2(1090.,1320.))/vec2(218.,122.)));
      panel += vec3(.025,.085,.23) * falloff((p-vec2(404.,1190.))/vec2(114.,205.));
      panel = mix(panel, vec3(.96,.98,1.), .1 * smoothstep(1220., 1306., p.y));
      metal = mix(metal, panel, smoothstep(30., 41., min(p.x, 1278. - p.x)));
      float slot = box(fader, vec2(7.,halfTravel + 22.), 7.);
      float tick = abs(mod(fader.y + 8.33, 16.66) - 8.33);
      if ((abs(fader.x) < 30. && abs(fader.x) > 15. && abs(fader.y) < 89.) ||
          (index > 0 && abs(fader.y) < 2. && p.x < 1236.)) {
        // Stop the center line at the lip so it doesn't bend down the slot.
        float mask = smoothstep(2.,4.,slot);
        metal += .22 * mask * falloff(vec2((tick - 1.7) / .7,0.));
        metal *= 1. - .88 * mask * (1. - smoothstep(.65, 1.6, tick));
      }
      metal = mix(metal, vec3(.012,.012,.02), 1. - smoothstep(-1.,1.,slot));
      z -= 7. * (1. - smoothstep(-1.,4.,slot));
    }
    handle = fader + vec2(0., levels[index] * (halfTravel / 12.));
    slider = 2. + float(index);
    halfSize = vec2(16.,24.);
    radius = 6.;
    float captionY = compact ? 1293. : 1298.;
    if (abs(fader.x) < 44. && abs(p.y - captionY) < 15.) {
      lettering = label(vec2(fader.x,p.y - captionY), float(index), 0.);
    }
    vec2 button = p - vec2(172.,compact ? 1184. : 1183.5);
    float spacing = compact ? 78. : 82.5;
    float option = clamp(round(button.y / spacing), -1., 1.);
    button.y -= option * spacing;
    float cap = box(button, compact ? vec2(46.,24.) : vec2(32.,15.5),6.);
    if (cap < 1.) {
      // The three EQ buttons follow the five transport keys.
      float down = pressed.x == 5. + (option + 1.) ? pressure : 0.;
      z += (10. - 6. * down) * smoothstep(0., 5., -cap);
      metal = mix(vec3(.065,.065,.09), vec3(.82,.83,.86), smoothstep(1.,3.,-cap));
      lettering = label(vec2(button.x, p.y - round(p.y - button.y) - down * 1.5), option + 1., 1.);
    }
  } else {
    z = plate(box(p - vec2(639.,(height + 1310.) * .5), vec2(618.,(height - 1348.) * .5),20.));
    float list = box(p - vec2(589.,(height + 1320.) * .5), vec2(555.,(height - 1392.) * .5),5.);
    z *= smoothstep(-1.,4.,list);
    if (abs(p.y - 1342.) < 10. && abs(p.x - 639.) < 94.) z += 1.8 * darkInk(metal);
    if (p.y > 1356. && p.y < height - 36.) {
      // The playlist grows in compact mode. Stamp text at its natural aspect.
      float pitch = (height - 1392.) / 3.;
      float index = floor((p.y - 1356.) / pitch);
      vec2 center = vec2(1199.,1356. + (index + .5) * pitch);
      float cap = box(p - center,vec2(43.,pitch * .5),6.);
      if (cap < 0.) {
        float down = pressed.x == 8. + index ? pressure : 0.;
        z += (8. - 5. * down) * smoothstep(0.,6.,-cap);
        metal = mix(vec3(.065,.065,.09), vec3(.82,.83,.86), smoothstep(1.,3.,-cap));
        if (abs(p.y - center.y) < 24.) {
          lettering = label(p - round(center) - vec2(0.,1.5 * down),index,2.);
        }
      }
    }
  }

  z += 1.8 * lettering;
  metal = mix(metal, vec3(.085,.075,.08), lettering);
  float grip = 0.;
  if (slider >= 0.) {
    float cap = box(handle,halfSize,radius);
    if (cap < 0.) {
      float down = pressed.y == slider ? pressure : 0.;
      vec2 unit = handle / halfSize;
      // Machine the grip in relief. Its paint contains no baked reflections.
      float crown = slider == 1. ? .8 : 5.5;
      float face = 22.5 - 5. * down - crown * unit.y * unit.y;
      float groove = 0.;
      if (slider == 0.) {
        float ribs = 1. - smoothstep(145.,149.,abs(handle.x));
        face += .48 * ribs * cos(handle.x * 1.12);
        groove = exp(-pow(abs(abs(handle.x) - 149.) * .82,2.));
      } else if (slider == 1.) {
        face += .9 * cos(handle.x * .58) - 2. * unit.x * unit.x;
        groove = 1. - smoothstep(.8,2.1,abs(handle.x));
      } else {
        face -= 1.25 * unit.x * unit.x;
        // A broad upper shoulder catches the light above the lower ridges.
        face += mix(.24,.48,smoothstep(-3.,4.,handle.y)) * cos(handle.y * .42);
        groove = 1. - smoothstep(1.,2.6,abs(handle.y));
      }
      z = mix(z, face - 1.8 * groove, smoothstep(0., 4., -cap));
      metal = vec3(.78,.60,.42) * (1. - .88 * groove);
      grip = 1.;
    }
  }

  float outer = box(p - vec2(639.,height * .5),vec2(635.,height * .5 - 4.),32.);
  z += 4. * falloff(vec2((outer + 7.) / 6.,0.));
  z *= smoothstep(0.,5.,-outer);
  paint = vec4(metal, mix(.5 * gold, 1., grip));
  // Two normalized channels preserve shallow curvatures with linear filtering
  // on WebGL 2 devices without floating-point render targets.
  float encoded = z * (255. / 32.);
  elevation = vec2(floor(encoded) / 255., fract(encoded));
}
