import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  Easing,
  Keyboard,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { FONTS } from '../theme/typography';

export type ToastVariant = 'success' | 'error' | 'info' | 'warning';

export type ToastOptions = {
  variant: ToastVariant;
  title: string;
  message: string;
  durationMs?: number;
};

type ActiveToast = ToastOptions & { id: number };

type ToastContextValue = {
  showToast: (options: ToastOptions) => void;
  hideToast: () => void;
};

const FallbackInsetsContext = createContext<{ bottom?: number } | null>(null);
const ToastContext = createContext<ToastContextValue>({
  showToast: () => {},
  hideToast: () => {},
});

const VARIANT_META: Record<
  ToastVariant,
  { accent: string; bgTint: string }
> = {
  success: { accent: '#22C55E', bgTint: '#0B3A3D' },
  error: { accent: '#EF4444', bgTint: '#3A0E22' },
  info: { accent: '#38BDF8', bgTint: '#092B68' },
  warning: { accent: '#F59E0B', bgTint: '#3A280A' },
};

function ToastIcon({ variant, color }: { variant: ToastVariant; color: string }) {
  if (variant === 'success') {
    return (
      <Svg width={22} height={22} viewBox="0 0 24 24">
        <Circle cx="12" cy="12" r="10" fill={color} />
        <Path
          d="M7.5 12.2 L10.6 15.2 L16.8 9"
          stroke="#051738"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </Svg>
    );
  }
  if (variant === 'error') {
    return (
      <Svg width={22} height={22} viewBox="0 0 24 24">
        <Circle cx="12" cy="12" r="10" fill={color} />
        <Path
          d="M8.5 8.5 L15.5 15.5 M15.5 8.5 L8.5 15.5"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </Svg>
    );
  }
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Circle cx="12" cy="12" r="10" fill={color} />
      <Path
        d="M12 7.5 V13 M12 16.5 V16.7"
        stroke="#051738"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ActiveToast | null>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const insets = useContext(SafeAreaInsetsContext ?? FallbackInsetsContext);
  const baseBottom = Math.max(insets?.bottom ?? 0, 12) + 14;
  const bottomOffset =
    Platform.OS === 'ios' && keyboardHeight > 0
      ? keyboardHeight + 12
      : baseBottom;

  useEffect(() => {
    const showEvent =
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent =
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const subShow = Keyboard.addListener(showEvent, evt => {
      setKeyboardHeight(evt.endCoordinates?.height ?? 0);
    });
    const subHide = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });
    return () => {
      subShow.remove();
      subHide.remove();
    };
  }, []);

  const translateY = useRef(new Animated.Value(28)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const idCounterRef = useRef(0);
  const lastShownRef = useRef<{
    variant: ToastVariant;
    title: string;
    message: string;
  } | null>(null);
  const dismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeAnimRef = useRef<Animated.CompositeAnimation | null>(null);

  const clearTimersAndAnims = useCallback(() => {
    if (dismissTimerRef.current) {
      clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
    activeAnimRef.current?.stop();
    activeAnimRef.current = null;
  }, []);

  const hideToast = useCallback(() => {
    lastShownRef.current = null;
    clearTimersAndAnims();
    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 0,
        duration: 200,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 20,
        duration: 200,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    activeAnimRef.current = anim;
    anim.start(({ finished }) => {
      if (finished) {
        setToast(null);
      }
    });
  }, [clearTimersAndAnims, opacity, translateY]);

  const showToast = useCallback(
    (options: ToastOptions) => {
      const durationMs = Math.min(
        Math.max(options.durationMs ?? 3000, 2200),
        4500,
      );
      const prev = lastShownRef.current;
      if (
        prev &&
        prev.variant === options.variant &&
        prev.title === options.title &&
        prev.message === options.message &&
        dismissTimerRef.current
      ) {
        clearTimeout(dismissTimerRef.current);
        const sameId = idCounterRef.current;
        dismissTimerRef.current = setTimeout(() => {
          if (idCounterRef.current === sameId) {
            hideToast();
          }
        }, durationMs);
        return;
      }

      clearTimersAndAnims();
      lastShownRef.current = {
        variant: options.variant,
        title: options.title,
        message: options.message,
      };
      const nextId = ++idCounterRef.current;

      translateY.setValue(28);
      opacity.setValue(0);
      setToast({ ...options, id: nextId });

      const enterAnim = Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 220,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: 0,
          duration: 240,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]);
      activeAnimRef.current = enterAnim;
      enterAnim.start();

      dismissTimerRef.current = setTimeout(() => {
        if (idCounterRef.current === nextId) {
          hideToast();
        }
      }, durationMs);
    },
    [clearTimersAndAnims, hideToast, opacity, translateY],
  );

  useEffect(() => () => clearTimersAndAnims(), [clearTimersAndAnims]);

  const meta = toast ? VARIANT_META[toast.variant] : null;

  return (
    <ToastContext.Provider value={{ showToast, hideToast }}>
      {children}
      {toast && meta && (
        <View
          pointerEvents="box-none"
          style={[styles.overlay, { bottom: bottomOffset }]}
        >
          <Animated.View
            testID="arena-toast"
            accessibilityRole={
              toast.variant === 'error' || toast.variant === 'warning'
                ? 'alert'
                : undefined
            }
            accessibilityLiveRegion="polite"
            style={[
              styles.card,
              {
                borderColor: meta.accent,
                backgroundColor: '#071E54',
                shadowColor: meta.accent,
                opacity,
                transform: [{ translateY }],
              },
            ]}
          >
            <View
              style={[styles.accentBar, { backgroundColor: meta.accent }]}
            />
            <View style={styles.iconWrap}>
              <ToastIcon variant={toast.variant} color={meta.accent} />
            </View>
            <View style={styles.textWrap}>
              <Text style={styles.title} numberOfLines={1}>
                {toast.title}
              </Text>
              <Text style={styles.message}>{toast.message}</Text>
            </View>
          </Animated.View>
        </View>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 2000,
    elevation: 2000,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1.5,
    paddingVertical: 11,
    paddingRight: 14,
    paddingLeft: 10,
    overflow: 'hidden',
    elevation: 14,
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  accentBar: {
    width: 4,
    alignSelf: 'stretch',
    borderRadius: 2,
    marginRight: 10,
  },
  iconWrap: {
    marginRight: 10,
  },
  textWrap: {
    flex: 1,
  },
  title: {
    color: '#FFE885',
    fontSize: 13.5,
    fontFamily: FONTS.bold,
  },
  message: {
    color: '#E2EEFF',
    fontSize: 12,
    fontFamily: FONTS.medium,
    marginTop: 2,
    lineHeight: 16,
  },
});
