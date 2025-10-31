import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Image,
  Modal,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import type {
  FlatList as FlatListType,
  ListRenderItem,
  NativeScrollEvent,
  NativeSyntheticEvent,
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { ImageZoom } from '../../src';

type GalleryItem = {
  id: string;
  title: string;
  subtitle: string;
  uri: string;
};

type ScalePreset = {
  id: string;
  label: string;
  min: number;
  max: number;
};

const GALLERY: GalleryItem[] = [
  {
    id: 'fjord',
    title: 'Norwegian Fjord',
    subtitle: 'Photo by Robert Bye',
    uri: 'https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=1400&q=80',
  },
  {
    id: 'desert',
    title: 'Sahara Dunes',
    subtitle: 'Photo by Dan Grinwis',
    uri: 'https://images.unsplash.com/photo-1477587458883-47145ed94245?auto=format&fit=crop&w=1400&q=80',
  },
  {
    id: 'forest',
    title: 'Redwood Forest',
    subtitle: 'Photo by Vlad Bagacian',
    uri: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1400&q=80',
  },
];

const SCALE_PRESETS: ScalePreset[] = [
  { id: 'fit', label: 'Fit (1x - 3x)', min: 1, max: 3 },
  { id: 'detail', label: 'Detail (1x - 5x)', min: 1, max: 5 },
  { id: 'macro', label: 'Macro (2x - 8x)', min: 2, max: 8 },
];

type ControlSwitchProps = {
  label: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
};

type ChipButtonProps = {
  label: string;
  active: boolean;
  onPress: () => void;
};

type MetricProps = {
  label: string;
  value: string;
};

type SelectImageOptions = {
  keepModalOpen?: boolean;
};

const ControlSwitch = ({ label, value, onValueChange }: ControlSwitchProps) => {
  return (
    <View style={styles.controlRow}>
      <Text style={styles.controlLabel}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: '#3c3c43', true: '#4f8bff' }}
        thumbColor={value ? '#f5f5f5' : '#d1d1d6'}
        ios_backgroundColor="#3c3c43"
      />
    </View>
  );
};

const ChipButton = ({ label, active, onPress }: ChipButtonProps) => {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.chip, active && styles.chipActive]}
    >
      <Text style={[styles.chipLabel, active && styles.chipLabelActive]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
};

const Metric = ({ label, value }: MetricProps) => {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
    </View>
  );
};

export default function App() {
  const { width: windowWidth } = useWindowDimensions();
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);

  const _initialPreset = SCALE_PRESETS[1] ??
    SCALE_PRESETS[0] ?? { id: 'fit', label: 'Fit', min: 1, max: 3 };

  const [activePresetId, setActivePresetId] = useState<ScalePreset['id']>(
    _initialPreset.id
  );
  const [minScale, setMinScale] = useState(_initialPreset.min);
  const [maxScale, setMaxScale] = useState(_initialPreset.max);
  const [doubleTapEnabled, setDoubleTapEnabled] = useState(true);
  const [pinchEnabled, setPinchEnabled] = useState(true);
  const [panEnabled, setPanEnabled] = useState(true);
  const [showLoading, setShowLoading] = useState(true);
  const [currentScale, setCurrentScale] = useState(minScale);
  const [isZooming, setIsZooming] = useState(false);
  const [openInModal, setOpenInModal] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [modalViewerWidth, setModalViewerWidth] = useState(0);

  const modalFlatListRef = useRef<FlatListType<GalleryItem>>(null);

  const currentImage = useMemo<GalleryItem>(() => {
    // Ensure we always return a GalleryItem even if the index is out of range
    return GALLERY[selectedImageIndex] ?? GALLERY[0]!;
  }, [selectedImageIndex]);

  const handleSelectImage = useCallback(
    (index: number, options: SelectImageOptions = {}) => {
      const { keepModalOpen = false } = options;
      setSelectedImageIndex(index);
      setCurrentScale(minScale);
      setIsZooming(false);
      if (!keepModalOpen) {
        setModalVisible(false);
      }
    },
    [minScale]
  );

  const handleScaleChange = useCallback((scale: number) => {
    setCurrentScale(Number(scale.toFixed(2)));
  }, []);

  const handlePresetChange = useCallback((preset: ScalePreset) => {
    setActivePresetId(preset.id);
    setMinScale(preset.min);
    setMaxScale(preset.max);
    setCurrentScale(preset.min);
    setIsZooming(false);
    setModalVisible(false);
  }, []);

  const handleZoomBegin = useCallback(() => {
    setIsZooming(true);
  }, []);

  const handleZoomEnd = useCallback(() => {
    setIsZooming(false);
  }, []);

  const handleOpenModal = useCallback(() => {
    if (!openInModal) {
      return;
    }
    setModalVisible(true);
  }, [openInModal]);

  const handleCloseModal = useCallback(() => {
    setModalVisible(false);
    setCurrentScale(minScale);
    setIsZooming(false);
  }, [minScale]);

  useEffect(() => {
    if (!openInModal) {
      setModalVisible(false);
      setCurrentScale(minScale);
      setIsZooming(false);
    }
  }, [openInModal, minScale]);

  useEffect(() => {
    if (modalVisible) {
      setCurrentScale(minScale);
    }
  }, [modalVisible, minScale]);

  const slideWidth = useMemo(() => {
    if (modalViewerWidth > 0) {
      return modalViewerWidth;
    }
    return Math.max(windowWidth - 48, 1);
  }, [modalViewerWidth, windowWidth]);

  const scrollLockThreshold = 0.05;
  const modalScrollEnabled = currentScale <= minScale + scrollLockThreshold;

  useEffect(() => {
    if (!modalVisible || !modalFlatListRef.current) {
      return;
    }

    const timeout = setTimeout(() => {
      try {
        modalFlatListRef.current?.scrollToIndex({
          index: selectedImageIndex,
          animated: false,
        });
      } catch {
        // No-op: list may not be ready yet.
      }
    }, 0);

    return () => clearTimeout(timeout);
  }, [modalVisible, selectedImageIndex, slideWidth]);

  const getModalItemLayout = useCallback(
    (_: unknown, index: number) => ({
      length: slideWidth,
      offset: slideWidth * index,
      index,
    }),
    [slideWidth]
  );

  const handleModalMomentumEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, layoutMeasurement } = event.nativeEvent;
      if (!layoutMeasurement?.width) {
        return;
      }

      const nextIndex = Math.round(contentOffset.x / layoutMeasurement.width);
      if (nextIndex !== selectedImageIndex) {
        handleSelectImage(nextIndex, { keepModalOpen: true });
      }
    },
    [handleSelectImage, selectedImageIndex]
  );

  const renderModalItem = useCallback<ListRenderItem<GalleryItem>>(
    ({ item, index }) => {
      const isActive = index === selectedImageIndex;
      const allowPan =
        panEnabled && (!modalVisible || (isActive && !modalScrollEnabled));

      return (
        <View style={[styles.modalSlide, { width: slideWidth }]}>
          <ImageZoom
            key={`${item.id}-${activePresetId}-modal`}
            uri={item.uri}
            minScale={minScale}
            maxScale={maxScale}
            doubleTapToZoom={doubleTapEnabled}
            pinchToZoom={pinchEnabled}
            panEnabled={allowPan}
            showLoading={showLoading}
            loadingColor="#4f8bff"
            errorColor="#ff453a"
            backgroundColor="#000000"
            onScaleChange={(scale) => {
              if (isActive) {
                handleScaleChange(scale);
              }
            }}
            onZoomBegin={() => {
              if (isActive) {
                handleZoomBegin();
              }
            }}
            onZoomEnd={() => {
              if (isActive) {
                handleZoomEnd();
              }
            }}
            style={styles.modalZoomContainer}
            imageStyle={styles.modalZoomImage}
          />
          <Text style={styles.modalSubtitle}>{item.subtitle}</Text>
        </View>
      );
    },
    [
      activePresetId,
      doubleTapEnabled,
      handleScaleChange,
      handleZoomBegin,
      handleZoomEnd,
      maxScale,
      minScale,
      modalScrollEnabled,
      modalVisible,
      panEnabled,
      pinchEnabled,
      selectedImageIndex,
      showLoading,
      slideWidth,
    ]
  );

  const activePreset = useMemo(
    () =>
      SCALE_PRESETS.find((preset) => preset.id === activePresetId) ??
      SCALE_PRESETS[0],
    [activePresetId]
  );

  const imageKey = `${currentImage?.id ?? 'unknown'}-${activePreset?.id ?? activePresetId}`;

  return (
    <GestureHandlerRootView style={styles.root}>
      <StatusBar barStyle="light-content" />
      <SafeAreaView style={styles.root}>
        <View style={styles.content}>
          <View style={styles.header}>
            <Text style={styles.title}>Image Zoom Playground</Text>
            <Text style={styles.subtitle}>
              Choose a photo, then pinch, pan, or double tap to explore it.
            </Text>
          </View>

          <View style={styles.viewer}>
            {openInModal ? (
              <TouchableOpacity
                accessibilityRole="button"
                activeOpacity={0.85}
                onPress={handleOpenModal}
                style={styles.viewerPreview}
              >
                <Image
                  source={{ uri: currentImage.uri }}
                  style={styles.previewImage}
                  resizeMode="cover"
                />
                <View style={styles.previewOverlay}>
                  <Text style={styles.previewOverlayTitle}>
                    Tap to open full screen
                  </Text>
                  <Text style={styles.previewOverlaySubtitle}>
                    Modal zoom with all gestures
                  </Text>
                </View>
              </TouchableOpacity>
            ) : (
              <ImageZoom
                key={imageKey}
                uri={currentImage.uri}
                minScale={minScale}
                maxScale={maxScale}
                doubleTapToZoom={doubleTapEnabled}
                pinchToZoom={pinchEnabled}
                panEnabled={panEnabled}
                showLoading={showLoading}
                loadingColor="#4f8bff"
                errorColor="#ff453a"
                backgroundColor="#050505"
                onScaleChange={handleScaleChange}
                onZoomBegin={handleZoomBegin}
                onZoomEnd={handleZoomEnd}
                style={styles.zoomContainer}
                imageStyle={styles.zoomImage}
              />
            )}
            <View style={styles.caption}>
              <Text style={styles.captionTitle}>{currentImage.title}</Text>
              <Text style={styles.captionSubtitle}>
                {currentImage.subtitle}
              </Text>
            </View>
          </View>

          <ScrollView
            style={styles.panel}
            contentContainerStyle={styles.panelContent}
            bounces={false}
          >
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Gallery</Text>
              <View style={styles.chipRow}>
                {GALLERY.map((item, index) => (
                  <ChipButton
                    key={item.id}
                    label={item.title}
                    active={selectedImageIndex === index}
                    onPress={() => handleSelectImage(index)}
                  />
                ))}
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Interaction</Text>
              <View style={styles.switchGroup}>
                <View style={styles.switchItem}>
                  <ControlSwitch
                    label="Double tap to zoom"
                    value={doubleTapEnabled}
                    onValueChange={setDoubleTapEnabled}
                  />
                </View>
                <View style={styles.switchItem}>
                  <ControlSwitch
                    label="Pinch to zoom"
                    value={pinchEnabled}
                    onValueChange={setPinchEnabled}
                  />
                </View>
                <View style={styles.switchItem}>
                  <ControlSwitch
                    label="Pan enabled"
                    value={panEnabled}
                    onValueChange={setPanEnabled}
                  />
                </View>
                <View style={styles.switchItem}>
                  <ControlSwitch
                    label="Show loading indicator"
                    value={showLoading}
                    onValueChange={setShowLoading}
                  />
                </View>
                <View style={styles.switchItem}>
                  <ControlSwitch
                    label="Open modal on tap"
                    value={openInModal}
                    onValueChange={setOpenInModal}
                  />
                </View>
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Zoom Presets</Text>
              <View style={styles.chipRow}>
                {SCALE_PRESETS.map((preset) => (
                  <ChipButton
                    key={preset.id}
                    label={preset.label}
                    active={activePresetId === preset.id}
                    onPress={() => handlePresetChange(preset)}
                  />
                ))}
              </View>
            </View>

            <View style={[styles.section, styles.metricsSection]}>
              <View style={styles.metricsRow}>
                <Metric
                  label="Min / Max"
                  value={`${minScale.toFixed(1)}x - ${maxScale.toFixed(1)}x`}
                />
                <Metric
                  label="Current Scale"
                  value={`${currentScale.toFixed(2)}x`}
                />
                <Metric label="State" value={isZooming ? 'Zooming' : 'Idle'} />
              </View>
            </View>
          </ScrollView>
          <Modal
            visible={modalVisible}
            transparent
            animationType="fade"
            onRequestClose={handleCloseModal}
          >
            <View style={styles.modalBackdrop}>
              <GestureHandlerRootView style={styles.modalRoot}>
                <SafeAreaView style={styles.modalSafeArea}>
                  <View style={styles.modalHeader}>
                    <Text style={styles.modalHeaderTitle}>
                      {currentImage.title}
                    </Text>
                    <TouchableOpacity
                      accessibilityRole="button"
                      onPress={handleCloseModal}
                      style={styles.modalCloseButton}
                    >
                      <Text style={styles.modalCloseLabel}>Close</Text>
                    </TouchableOpacity>
                  </View>
                  <View
                    style={[styles.modalViewer]}
                    onLayout={(event) =>
                      setModalViewerWidth(event.nativeEvent.layout.width)
                    }
                  >
                    <FlatList
                      ref={modalFlatListRef}
                      data={GALLERY}
                      horizontal
                      pagingEnabled
                      showsHorizontalScrollIndicator={false}
                      keyExtractor={(item) => item.id}
                      renderItem={renderModalItem}
                      onMomentumScrollEnd={handleModalMomentumEnd}
                      style={styles.modalFlatList}
                      contentContainerStyle={styles.modalListContent}
                      getItemLayout={getModalItemLayout}
                      initialScrollIndex={selectedImageIndex}
                      scrollEnabled={modalScrollEnabled}
                      extraData={{
                        selectedImageIndex,
                        minScale,
                        maxScale,
                        currentScale,
                        modalScrollEnabled,
                      }}
                    />
                  </View>
                </SafeAreaView>
              </GestureHandlerRootView>
            </View>
          </Modal>
        </View>
      </SafeAreaView>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#050505',
  },
  content: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: '600',
    color: '#f5f5f7',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#9b9ba1',
    lineHeight: 20,
  },
  viewer: {
    flex: 1,
    marginHorizontal: 24,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#1f1f24',
    backgroundColor: '#050505',
  },
  viewerPreview: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#050505',
  },
  previewImage: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 12,
  },
  previewOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    paddingVertical: 18,
    backgroundColor: 'rgba(5, 5, 5, 0.75)',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#1f1f24',
  },
  previewOverlayTitle: {
    color: '#f5f5f7',
    fontSize: 16,
    fontWeight: '600',
  },
  previewOverlaySubtitle: {
    color: '#9b9ba1',
    fontSize: 12,
    marginTop: 4,
  },
  zoomContainer: {
    flex: 1,
    backgroundColor: '#050505',
  },
  zoomImage: {
    borderRadius: 12,
  },
  caption: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: 'rgba(5, 5, 5, 0.84)',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#1f1f24',
  },
  captionTitle: {
    color: '#f5f5f7',
    fontSize: 16,
    fontWeight: '600',
  },
  captionSubtitle: {
    color: '#9b9ba1',
    fontSize: 12,
    marginTop: 2,
  },
  panel: {
    maxHeight: 280,
    marginTop: 16,
  },
  panelContent: {
    paddingHorizontal: 24,
    paddingBottom: 32,
  },
  section: {
    marginBottom: 20,
  },
  switchGroup: {
    marginTop: 12,
  },
  switchItem: {
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#f5f5f7',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 12,
    marginHorizontal: -4,
  },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
    backgroundColor: '#1f1f24',
    marginHorizontal: 4,
    marginBottom: 8,
  },
  chipActive: {
    backgroundColor: '#4f8bff',
  },
  chipLabel: {
    fontSize: 13,
    color: '#d1d1d6',
    fontWeight: '500',
  },
  chipLabelActive: {
    color: '#050505',
  },
  controlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#121217',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1f1f24',
  },
  controlLabel: {
    fontSize: 14,
    color: '#f5f5f7',
  },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginRight: -12,
  },
  metric: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#121217',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1f1f24',
    marginRight: 12,
  },
  metricLabel: {
    fontSize: 12,
    color: '#9b9ba1',
    marginBottom: 4,
  },
  metricValue: {
    fontSize: 16,
    fontWeight: '600',
    color: '#f5f5f7',
  },
  metricsSection: {
    marginBottom: 0,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(5, 5, 5, 0.92)',
  },
  modalRoot: {
    flex: 1,
  },
  modalSafeArea: {
    flex: 1,
    justifyContent: 'center',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 16,
  },
  modalHeaderTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#f5f5f7',
    flex: 1,
    marginRight: 12,
  },
  modalCloseButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: '#1f1f24',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#2c2c33',
  },
  modalCloseLabel: {
    color: '#f5f5f7',
    fontSize: 14,
    fontWeight: '600',
  },
  modalViewer: {
    flex: 1,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#1f1f24',
    backgroundColor: '#050505',
  },
  modalFlatList: {
    flex: 1,
  },
  modalListContent: {
    flexGrow: 1,
  },
  modalSlide: {
    flex: 1,
    padding: 12,
  },
  modalZoomContainer: {
    flex: 1,
    backgroundColor: '#000000',
    borderRadius: 12,
  },
  modalZoomImage: {
    borderRadius: 12,
  },
  modalSubtitle: {
    marginTop: 12,
    textAlign: 'center',
    color: '#9b9ba1',
    fontSize: 13,
  },
});
