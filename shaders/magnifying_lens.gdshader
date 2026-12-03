shader_type canvas_item;

uniform sampler2D color_tex : source_color, filter_linear;
uniform vec2 lens_center = vec2(0.38, 0.48);
uniform float lens_radius = 0.165;
uniform float aspect = 1.77778;
uniform float zoom_blend = 0.0;
uniform float pulse_time = 0.0;
uniform float road_flash = 0.0;

void fragment() {
	vec2 uv = UV;
	vec2 diff = uv - lens_center;
	vec2 scaled = vec2(diff.x * aspect, diff.y);
	float dist = length(scaled);

	float active_radius = mix(lens_radius, 1.95, zoom_blend * zoom_blend);
	vec4 base_sketch = texture(TEXTURE, uv);
	// Subtle warm vintage paper vignette outside lens
	float edge_v = length((uv - vec2(0.5)) * vec2(1.0, 0.92));
	base_sketch.rgb *= mix(1.0, 0.88, smoothstep(0.45, 0.95, edge_v));

	float rim_w = mix(0.011, 0.002, zoom_blend);
	float glass_alpha = 1.0 - smoothstep(active_radius - 0.004, active_radius + 0.003, dist);

	// Soft drop shadow on the paper just outside the plastic rim
	float shadow_band = smoothstep(active_radius + 0.036, active_radius, dist)
		* smoothstep(active_radius - 0.004, active_radius + 0.006, dist);
	base_sketch.rgb *= (1.0 - shadow_band * 0.28 * (1.0 - zoom_blend));

	if (dist < active_radius + rim_w) {
		float r_norm = clamp(dist / max(active_radius, 0.001), 0.0, 1.0);
		float r2 = r_norm * r_norm;
		// Convex glass magnification (pinches gently outward from lens center)
		float mag = mix(0.15, 0.0, zoom_blend);
		vec2 sample_uv = clamp(lens_center + diff * (1.0 - mag * (1.0 - r2)), vec2(0.001), vec2(0.999));
		vec4 col_sample = texture(color_tex, sample_uv);

		// Subtle warm sunlight specular glint on the top-left glass dome
		vec2 glint_pos = scaled / max(active_radius, 0.001) - vec2(-0.34, -0.36);
		float glint = exp(-dot(glint_pos, glint_pos) * 18.0) * 0.16 * (1.0 - zoom_blend);
		// Faint cool rim refraction ring
		float inner_bevel = smoothstep(0.84, 0.99, r_norm) * 0.10 * (1.0 - zoom_blend);
		col_sample.rgb = clamp(col_sample.rgb + vec3(glint) + vec3(0.06, 0.09, 0.12) * inner_bevel, 0.0, 1.0);

		vec3 out_rgb = mix(base_sketch.rgb, col_sample.rgb, glass_alpha);

		// Vintage dark-tea plastic rim + brass pin highlight
		float outer_rim = (1.0 - smoothstep(active_radius + rim_w - 0.003, active_radius + rim_w + 0.003, dist))
			* smoothstep(active_radius - 0.004, active_radius + 0.002, dist);
		vec3 plastic_col = mix(vec3(0.32, 0.23, 0.17), vec3(0.74, 0.24, 0.18), road_flash * 0.7);
		float rim_shine = smoothstep(-0.3, 0.5, -scaled.x - scaled.y) * 0.22;
		out_rgb = mix(out_rgb, plastic_col + vec3(rim_shine), outer_rim * (1.0 - zoom_blend));

		// Subtle breathing reticle dot at center when hovering
		float dot_pulse = (1.0 - smoothstep(0.006, 0.011, dist)) * (0.35 + 0.2 * sin(pulse_time * 3.5)) * (1.0 - zoom_blend);
		out_rgb = mix(out_rgb, vec3(0.98, 0.93, 0.78), dot_pulse);

		COLOR = vec4(out_rgb, 1.0);
	} else {
		// Brief dust/truck-warning pulse if hitting the country road border
		vec3 warn_tint = mix(base_sketch.rgb, vec3(0.45, 0.36, 0.29), road_flash * 0.25);
		COLOR = vec4(warn_tint, 1.0);
	}
}
