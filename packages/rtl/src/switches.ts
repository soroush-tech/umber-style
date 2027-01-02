/** Which kinds of declaration `rtl` flips: each switch is on by default, except `urls`. */
export interface RtlOptions {
  /** `margin-left` and `margin-right`, and the second and fourth of four values of `margin`, and the same of `scroll-margin`. Default true. */
  margin?: boolean
  /** `padding-left` and `padding-right`, and the second and fourth of four values of `padding`, and the same of `scroll-padding`. Default true. */
  padding?: boolean
  /** The properties `left` and `right`, and the second and fourth of four values of `inset`. Default true. */
  inset?: boolean
  /** `border-left` and `border-right` with their `-width`, `-color` and `-style`, and four values of `border-width`, `border-color` and `border-style`. Default true. */
  border?: boolean
  /** The corners `border-top-left-radius` and the like, and the corners of `border-radius`, both axes of the `a / b` form. Default true. */
  borderRadius?: boolean
  /** `left` and `right` in `float` and `clear`. Default true. */
  float?: boolean
  /** `left` and `right` in `text-align`. Default true. */
  textAlign?: boolean
  /** `ltr` and `rtl` in `direction`. Default true. */
  direction?: boolean
  /** The horizontal offset of each shadow of `box-shadow`. Default true. */
  boxShadow?: boolean
  /** The horizontal offset of each shadow of `text-shadow`. Default true. */
  textShadow?: boolean
  /** The argument of `translateX()` and the horizontal argument of `translate()` and `translate3d()` in `transform`, and the first value of the `translate` property. Default true. */
  translateX?: boolean
  /** `left`, `right` and the horizontal percentage of `background-position` and `background-position-x`. Default true. */
  backgroundPosition?: boolean
  /** `e-resize` and `w-resize`, `ne-resize` and `nw-resize`, `se-resize` and `sw-resize`, `nesw-resize` and `nwse-resize` in `cursor`. Default true. */
  cursor?: boolean
  /** The words `left`, `right`, `ltr` and `rtl` in the address of a `url()`, in any declaration. Default false. */
  urls?: boolean
}

/** The value of each switch when it is not given. */
const DEFAULTS: Required<RtlOptions> = {
  margin: true,
  padding: true,
  inset: true,
  border: true,
  borderRadius: true,
  float: true,
  textAlign: true,
  direction: true,
  boxShadow: true,
  textShadow: true,
  translateX: true,
  backgroundPosition: true,
  cursor: true,
  urls: false,
}

/** The switches of `options`: each one given, or its default. */
export function readSwitches(options: RtlOptions): Required<RtlOptions> {
  // A switch given as undefined is not given: it keeps its default.
  const switches = { ...DEFAULTS }
  for (const key of Object.keys(DEFAULTS) as (keyof RtlOptions)[]) {
    switches[key] = options[key] ?? DEFAULTS[key]
  }
  return switches
}

/** The name of a plugin: `base`, followed by each switch that differs from its default, so that a stamp tells two settings apart. */
export function createName(base: string, switches: Required<RtlOptions>): string {
  const changed = (Object.keys(DEFAULTS) as (keyof RtlOptions)[])
    .filter((key) => switches[key] !== DEFAULTS[key])
    .map((key) => `${key}=${switches[key]}`)
  return changed.length === 0 ? base : `${base}:${changed.join(',')}`
}
