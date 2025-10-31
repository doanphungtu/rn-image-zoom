import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Image,
  StyleSheet,
  View,
  useWindowDimensions,
  type ViewStyle,
  type ImageStyle,
  ActivityIndicator,
  Text,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withDecay,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';

// Types
type PinchOptions = {
  toScale: number;
  fromScale: number;
  origin: { x: number; y: number };
  delta: { x: number; y: number };
  offset: { x: number; y: number };
};

export interface ImageZoomProps {
  /**
   * Image source URI
   */
  uri: string;

  /**
   * Minimum scale factor
   * @default 1
   */
  minScale?: number;

  /**
   * Maximum scale factor
   * @default 5
   */
  maxScale?: number;

  /**
   * Enable double tap to zoom
   * @default true
   */
  doubleTapToZoom?: boolean;

  /**
   * Enable pinch to zoom
   * @default true
   */
  pinchToZoom?: boolean;

  /**
   * Enable pan/drag
   * @default true
   */
  panEnabled?: boolean;

  /**
   * Container style
   */
  style?: ViewStyle;

  /**
   * Image style
   */
  imageStyle?: ImageStyle;

  /**
   * Background color (theme key or custom value)
   * @default 'background.primary'
   */
  backgroundColor?: string;

  /**
   * Loading indicator color
   */
  loadingColor?: string;

  /**
   * Error placeholder color
   */
  errorColor?: string;

  /**
   * Show loading indicator
   * @default true
   */
  showLoading?: boolean;

  /**
   * Callback when scale changes
   */
  onScaleChange?: (scale: number) => void;

  /**
   * Callback when zoom begins
   */
  onZoomBegin?: () => void;

  /**
   * Callback when zoom ends
   */
  onZoomEnd?: () => void;

  /**
   * Callback when image loads
   */
  onLoad?: () => void;

  /**
   * Callback when image fails to load
   */
  onError?: (error: any) => void;

  /**
   * Animation duration
   * @default 200
   */
  animationDuration?: number;

  /**
   * Test ID for testing
   */
  testID?: string;
}

const pinchTransform = ({
  toScale,
  fromScale,
  delta,
  origin,
  offset,
}: PinchOptions) => {
  'worklet';

  const fromPinchX = -1 * (origin.x * fromScale - origin.x);
  const fromPinchY = -1 * (origin.y * fromScale - origin.y);
  const toPinchX = -1 * (origin.x * toScale - origin.x);
  const toPinchY = -1 * (origin.y * toScale - origin.y);

  const x = offset.x + toPinchX - fromPinchX + delta.x;
  const y = offset.y + toPinchY - fromPinchY + delta.y;
  return { x, y };
};

const clamp = (lowerBound: number, upperBound: number, value: number) => {
  'worklet';
  return Math.max(lowerBound, Math.min(value, upperBound));
};

const friction = (fraction: number) => {
  'worklet';
  return 0.75 * Math.pow(1 - fraction * fraction, 2);
};

export const ImageZoom: React.FC<ImageZoomProps> = ({
  uri,
  minScale = 1,
  maxScale = 5,
  doubleTapToZoom = true,
  pinchToZoom = true,
  panEnabled = true,
  style,
  imageStyle,
  backgroundColor,
  loadingColor,
  errorColor,
  showLoading = true,
  onScaleChange,
  onZoomBegin,
  onZoomEnd,
  onLoad,
  onError,
  animationDuration = 200,
  testID,
  // Extract space props for future use
  // TODO: Apply space props to container when needed
}) => {
  const { width, height } = useWindowDimensions();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const imageWidth = useSharedValue<number>(0);
  const imageHeight = useSharedValue<number>(0);

  const scale = useSharedValue<number>(1);
  const scaleOffset = useSharedValue<number>(1);

  const translateX = useSharedValue<number>(0);
  const translateY = useSharedValue<number>(0);
  const translateXOffset = useSharedValue<number>(0);
  const translateYOffset = useSharedValue<number>(0);

  const originX = useSharedValue<number>(0);
  const originY = useSharedValue<number>(0);

  const config = useMemo(
    () => ({
      duration: animationDuration,
      easing: Easing.linear,
    }),
    [animationDuration]
  );

  const boundaries = useDerivedValue(() => {
    const offsetX = Math.max(0, imageWidth.value * scale.value - width) / 2;
    const offsetY = Math.max(0, imageHeight.value * scale.value - height) / 2;

    return { x: offsetX, y: offsetY };
  }, [scale, imageWidth, imageHeight, width, height]);

  // Scale change callback
  const handleScaleChange = useCallback(
    (newScale: number) => {
      onScaleChange?.(newScale);
    },
    [onScaleChange]
  );

  // Zoom callbacks
  const handleZoomBegin = useCallback(() => {
    onZoomBegin?.();
  }, [onZoomBegin]);

  const handleZoomEnd = useCallback(() => {
    onZoomEnd?.();
  }, [onZoomEnd]);

  const isPinchActive = useSharedValue<boolean>(false);

  const pinch = Gesture.Pinch()
    .enabled(pinchToZoom)
    .onStart((e) => {
      isPinchActive.value = true;
      runOnJS(handleZoomBegin)();
      originX.value = e.focalX - imageWidth.value / 2;
      originY.value = e.focalY - imageHeight.value / 2;

      translateXOffset.value = translateX.value;
      translateYOffset.value = translateY.value;
      scaleOffset.value = scale.value;
    })
    .onUpdate((e) => {
      const toScale = Math.max(
        minScale,
        Math.min(maxScale, e.scale * scaleOffset.value)
      );
      const deltaX = e.focalX - imageWidth.value / 2 - originX.value;
      const deltaY = e.focalY - imageHeight.value / 2 - originY.value;

      const { x: toX, y: toY } = pinchTransform({
        toScale: toScale,
        fromScale: scaleOffset.value,
        origin: { x: originX.value, y: originY.value },
        offset: { x: translateXOffset.value, y: translateYOffset.value },
        delta: { x: deltaX, y: deltaY },
      });

      const boundX = Math.max(0, imageWidth.value * toScale - width) / 2;
      const boundY = Math.max(0, imageHeight.value * toScale - height) / 2;

      translateX.value = clamp(-1 * boundX, boundX, toX);
      translateY.value = clamp(-1 * boundY, boundY, toY);
      scale.value = toScale;

      runOnJS(handleScaleChange)(toScale);
    })
    .onEnd(() => {
      isPinchActive.value = false;
      runOnJS(handleZoomEnd)();

      if (scale.value < minScale) {
        scale.value = withTiming(minScale, config);
        translateX.value = withTiming(0, config);
        translateY.value = withTiming(0, config);
      }
    });

  const isWithinBoundX = useSharedValue<boolean>(true);
  const isWithinBoundY = useSharedValue<boolean>(true);

  const pan = Gesture.Pan()
    .enabled(panEnabled)
    .maxPointers(1)
    .onStart((_) => {
      cancelAnimation(translateX);
      cancelAnimation(translateY);

      translateXOffset.value = translateX.value;
      translateYOffset.value = translateY.value;
    })
    .onChange(
      ({
        translationX,
        translationY,
        changeX,
        changeY,
      }: {
        translationX: number;
        translationY: number;
        changeX: number;
        changeY: number;
      }) => {
        const toX = translateXOffset.value + translationX;
        const toY = translateYOffset.value + translationY;

        const { x: boundX, y: boundY } = boundaries.value;
        isWithinBoundX.value = toX >= -1 * boundX && toX <= boundX;
        isWithinBoundY.value = toY >= -1 * boundY && toY <= boundY;

        if (isWithinBoundX.value) {
          translateX.value = clamp(-1 * boundX, boundX, toX);
        } else {
          if (imageWidth.value * scale.value < width) {
            translateX.value = clamp(-1 * boundX, boundX, toX);
          } else {
            const fraction = (Math.abs(toX) - boundX) / width;
            const frictionX = friction(clamp(0, 1, fraction));
            translateX.value += changeX * frictionX;
          }
        }

        if (isWithinBoundY.value) {
          translateY.value = clamp(-1 * boundY, boundY, toY);
        } else {
          if (imageHeight.value * scale.value < height) {
            translateY.value = clamp(-1 * boundY, boundY, toY);
          } else {
            const fraction = (Math.abs(toY) - boundY) / width;
            const frictionY = friction(clamp(0, 1, fraction));
            translateY.value += changeY * frictionY;
          }
        }
      }
    )
    .onEnd(
      ({ velocityX, velocityY }: { velocityX: number; velocityY: number }) => {
        const { x: boundX, y: boundY } = boundaries.value;
        const toX = clamp(-1 * boundX, boundX, translateX.value);
        const toY = clamp(-1 * boundY, boundY, translateY.value);

        translateX.value = isWithinBoundX.value
          ? withDecay({ velocity: velocityX / 2, clamp: [-1 * boundX, boundX] })
          : withTiming(toX, config);

        translateY.value = isWithinBoundY.value
          ? withDecay({ velocity: velocityY / 2, clamp: [-1 * boundY, boundY] })
          : withTiming(toY, config);
      }
    );

  const doubleTap = Gesture.Tap()
    .enabled(doubleTapToZoom)
    .numberOfTaps(2)
    .maxDuration(250)
    .onStart((_) => {
      translateXOffset.value = translateX.value;
      translateYOffset.value = translateY.value;
    })
    .onEnd((e) => {
      if (isPinchActive.value) {
        return;
      }

      runOnJS(handleZoomBegin)();

      if (scale.value > 2) {
        translateX.value = withTiming(0, config);
        translateY.value = withTiming(0, config);
        scale.value = withTiming(minScale, config, () => {
          runOnJS(handleZoomEnd)();
          runOnJS(handleScaleChange)(minScale);
        });
        return;
      }

      const orgnX = e.x - imageWidth.value / 2;
      const orgnY = e.y - imageHeight.value / 2;
      const highestScreenDimension = Math.max(width, height);
      const higheststImageDimension = Math.max(
        imageWidth.value,
        imageHeight.value
      );

      const tapOrigin = width > height ? orgnX : orgnY;
      const toScale = Math.min(
        maxScale,
        ((highestScreenDimension + Math.abs(tapOrigin)) /
          higheststImageDimension) *
          2
      );

      const { x, y } = pinchTransform({
        fromScale: scale.value,
        toScale,
        origin: { x: orgnX, y: orgnY },
        offset: { x: translateXOffset.value, y: translateYOffset.value },
        delta: { x: 0, y: 0 },
      });

      const boundX = Math.max(0, (imageWidth.value * toScale - width) / 2);
      const boundY = Math.max(0, (imageHeight.value * toScale - height) / 2);

      translateX.value = withTiming(clamp(-boundX, boundX, x), config);
      translateY.value = withTiming(clamp(-boundY, boundY, y), config);
      scale.value = withTiming(toScale, config, () => {
        runOnJS(handleZoomEnd)();
        runOnJS(handleScaleChange)(toScale);
      });
    });

  const animatedStyle = useAnimatedStyle(() => ({
    width: imageWidth.value,
    height: imageHeight.value,
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  const initImage = useCallback(() => {
    setLoading(true);
    setError(false);

    Image.getSize(
      uri,
      (w, h) => {
        const isPortrait = width < height;
        const aspectRatio = w / h;

        if (isPortrait) {
          imageWidth.value = width;
          imageHeight.value = width / aspectRatio;
        } else {
          imageWidth.value = height * aspectRatio;
          imageHeight.value = height;
        }

        scale.value = withTiming(minScale, config);
        translateX.value = withTiming(0, config);
        translateY.value = withTiming(0, config);

        setLoading(false);
        onLoad?.();
      },
      (loadError) => {
        console.log('ImageZoom load error:', loadError);
        setLoading(false);
        setError(true);
        onError?.(loadError);
      }
    );
  }, [
    height,
    imageHeight,
    imageWidth,
    scale,
    translateX,
    translateY,
    uri,
    width,
    config,
    minScale,
    onLoad,
    onError,
  ]);

  useEffect(() => {
    initImage();
  }, [initImage]);

  // Determine background color
  const resolvedBackgroundColor = useMemo(() => {
    if (backgroundColor) {
      // Check if it's a theme key
      if (backgroundColor.includes('.')) {
        return backgroundColor;
      }
      return backgroundColor;
    }
    return '#121212';
  }, [backgroundColor]);

  const containerStyle = [
    styles.root,
    { backgroundColor: resolvedBackgroundColor },
    style,
  ];

  if (loading && showLoading) {
    return (
      <View style={containerStyle} testID={testID}>
        <ActivityIndicator size="large" color={loadingColor || '#007AFF'} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={containerStyle} testID={testID}>
        <Text style={[styles.errorText, { color: errorColor || '#FF3B30' }]}>
          Failed to load image
        </Text>
      </View>
    );
  }

  return (
    <View style={containerStyle} testID={testID}>
      <GestureDetector gesture={Gesture.Race(pan, pinch, doubleTap)}>
        <Animated.Image
          style={[animatedStyle, imageStyle]}
          source={{ uri: uri }}
          resizeMethod={'scale'}
        />
      </GestureDetector>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#121212',
  },
  errorText: {
    textAlign: 'center',
  },
});
