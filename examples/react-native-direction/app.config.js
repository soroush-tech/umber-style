// Expo Go sets the direction of the app from `extra` each time it opens a project, so a call of
// I18nManager.forceRTL does not last in it. `npm run start:rtl` serves the same app right to left.
const isForcedRtl = process.env.npm_lifecycle_event === 'start:rtl'

module.exports = {
  name: 'UmberStyle direction',
  slug: 'umber-style-react-native-direction-example',
  version: '0.0.0',
  orientation: 'default',
  userInterfaceStyle: 'light',
  extra: { supportsRTL: true, forcesRTL: isForcedRtl },
}
