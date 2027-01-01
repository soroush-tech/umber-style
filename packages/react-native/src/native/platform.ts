// The one module that imports the platform: the tests resolve `react-native` to a stand-in.
import * as platform from 'react-native'

export {
  AccessibilityInfo as platformAccessibility,
  Appearance as platformAppearance,
  Dimensions as platformDimensions,
  Pressable as platformPressable,
  StyleSheet as platformStyleSheet,
  View as platformView,
} from 'react-native'

/**
 * The platform's `Text`, the one component whose styled form reads the text scope. Read from the
 * namespace, so that a stand-in of the platform that has no `Text` gives `undefined`, which no component is.
 */
export const platformText: unknown = platform.Text

/** The platform's `TextInput`, the one component whose `textAlign` the platform does not mirror; read as `platformText` is. */
export const platformInput: unknown = platform.TextInput

/** Of `I18nManager`, what a platform or a stand-in of it may not have. */
const { I18nManager: manager } = platform as { I18nManager?: { readonly isRTL?: boolean } }

/** Whether the whole app is right to left. Read once: the platform changes it with a restart of the app. False where it does not say. */
export const isAppRtl = manager?.isRTL === true

/**
 * The built-in components of the platform, the ones whose props `@umber-style/is-prop-valid/react-native`
 * covers, but `SafeAreaView`, whose getter React Native deprecates with a warning; read on call, so that
 * importing this module loads none of them early. A namespace import, so that
 * a stand-in of the platform that has some of them only gives `undefined` for the rest.
 */
export function readPlatformElements(): readonly unknown[] {
  return [
    platform.ActivityIndicator,
    platform.Button,
    platform.FlatList,
    platform.Image,
    platform.ImageBackground,
    platform.KeyboardAvoidingView,
    platform.Modal,
    platform.Pressable,
    platform.RefreshControl,
    platform.ScrollView,
    platform.SectionList,
    platform.StatusBar,
    platform.Switch,
    platform.Text,
    platform.TextInput,
    platform.TouchableHighlight,
    platform.TouchableOpacity,
    platform.TouchableWithoutFeedback,
    platform.View,
    platform.VirtualizedList,
  ]
}
