import { isEmStyle, type NativeStyleObject, platformStyleSheet } from '../native'
import { isMotionKey } from './toNativeStyle'

/**
 * Whether the platform may take `style` as it is: not with a length in `em`, which is not its value yet,
 * and not with an animation or transition key, which the animated driver reads and the `StyleSheet` of
 * the web build refuses (`animationName`) and deletes from the object it is given.
 */
function isRegistrable(style: NativeStyleObject): boolean {
  return !isEmStyle(style) && !Object.keys(style).some(isMotionKey)
}

/**
 * The entries of `pairs` by name: the ones the platform may take registered with its `StyleSheet`, the
 * others as they are.
 */
export function registerStyles(
  pairs: readonly (readonly [string, NativeStyleObject])[]
): Record<string, NativeStyleObject> {
  const plain = pairs.filter(([, style]) => isRegistrable(style))
  const made = plain.length > 0 ? platformStyleSheet.create(Object.fromEntries(plain)) : {}
  return plain.length === pairs.length ? made : { ...Object.fromEntries(pairs), ...made }
}
