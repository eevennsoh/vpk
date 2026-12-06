# Glassen

This adapter imports `glassen@0.1.0` from npm. The MIT-licensed runtime and
React adapters live at [OutThisLife/glassen](https://github.com/OutThisLife/glassen).
The [license and third-party notice](../../../public/3p/glassen/license.txt)
travel with the packaged site and cover the WebAssembly core.

The catalog playground uses the upstream shared surface and a versioned canvas
source for the editable type. Instance count and typography are playground
settings. Use `Glassen` for a standalone lens and `GlassenSurface` with
`GlassenContent` for independently positioned lenses over stationary content.
The package also offers optional shape factories, nested physics, and CRT and
ASCII sources through its own entry points.

The focus ring in `glassen.css` restores the indicator suppressed by the
upstream stylesheet. Recheck this override when upgrading Glassen.
