import React from "react";

/** The same shield, clasp and angled signature as the approved iPhone concept.
 * Decorative only. Independently masked corners leave the reading area clear. */
const shield = "M32 28 Q58 20 98 32 C160 49 234 49 297 32 C331 24 353 18 358 45 C362 75 359 114 359 133 C357 214 307 272 204 318 Q195 324 187 318 C82 274 34 219 32 133 Q30 64 32 28 Z";
const clasp = "M91 139 C130 125 153 94 187 87 C210 81 232 88 251 105 C277 125 307 144 339 151 M97 164 C130 159 149 144 171 126 C188 111 206 111 224 124 C245 140 262 154 286 172 M111 177 C99 184 97 199 106 205 C116 211 130 203 137 194 C143 187 142 180 135 176 C128 172 118 172 111 177 Z M139 198 C127 205 125 220 134 226 C144 232 158 224 165 215 C171 208 170 201 163 197 C156 193 146 193 139 198 Z M165 220 C153 227 151 242 160 248 C170 254 184 246 191 237 C197 230 196 223 189 219 C182 215 172 215 165 220 Z M204 121 C232 140 271 174 277 186 C281 196 269 203 260 197 C243 185 231 175 215 164 M214 164 C230 176 251 195 253 205 C256 213 246 221 237 215 C224 205 208 192 196 181 M195 182 C214 198 236 216 237 225 C237 233 226 238 219 232 C207 222 197 214 187 205";

function Corner({ top }: { top: boolean }) {
  return (
    <svg className={top ? "meloan-signature meloan-signature-top" : "meloan-signature meloan-signature-bottom"} viewBox="0 0 390 360" focusable="false" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        <path d={shield} strokeWidth="1.5" opacity=".66" />
        <path d={clasp} strokeWidth="1" opacity=".63" />
        <path d={shield} strokeWidth=".7" opacity=".28" transform="translate(15 14) scale(.93)" />
      </g>
      <text x="192" y="188" textAnchor="middle" fill="currentColor" opacity=".47" fontSize="39" fontWeight="600" transform="rotate(-19 192 175)">Meloan</text>
    </svg>
  );
}

export function BrandCanvas() {
  return (
    <div className="meloan-brand-canvas" data-testid="meloan-brand-canvas" aria-hidden="true">
      <Corner top />
      <Corner top={false} />
    </div>
  );
}
