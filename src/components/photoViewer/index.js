import React, { useState } from 'react';
import { FlatList, Image, Modal, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MIcon from '../svgs';
import { ICON_NAMES } from '../svgs/icon_names';
import { normalize } from '../../assets/deviceInfo/normalize';
import { useT } from '../../locales/useT';
import styles from './styles';

// Full-screen photos ("Նկարներ" in Figma): swipe through them, dots show
// where you are. Figma's emotion row and "Էմոցիա" count under the photo are
// left out: gallery photos carry no emotions or counts from the server.
// `photos` are image sources; `index` is the one tapped (null hides it).
const PhotoViewer = ({ photos, index, onClose }) => {
  const t = useT();
  const { width } = useWindowDimensions();
  const [page, setPage] = useState(index || 0);
  // A new tap (another index) starts on that photo.
  const [shownFor, setShownFor] = useState(index);
  if (shownFor !== index) {
    setShownFor(index);
    setPage(index || 0);
  }
  const visible = index != null && photos.length > 0;
  const frame = width - normalize(32);

  return (
    <Modal
      visible={visible}
      animationType="fade"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.screen}>
        <TouchableOpacity
          style={styles.back}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('Հետ')}
          testID="photo-viewer-close"
        >
          <MIcon name={ICON_NAMES.ARROWS.BACK} width={normalize(24)} height={normalize(24)} />
        </TouchableOpacity>
        {visible ? (
          <View style={styles.stage}>
            <FlatList
              data={photos}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              initialScrollIndex={index}
              getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
              keyExtractor={(item, i) => String(item?.id ?? i)}
              onMomentumScrollEnd={event =>
                setPage(Math.round(event.nativeEvent.contentOffset.x / width))
              }
              renderItem={({ item }) => (
                <View style={[styles.page, { width }]}>
                  <Image
                    source={item?.uri ? { uri: item.uri } : item}
                    style={[styles.photo, { width: frame }]}
                    resizeMode="cover"
                  />
                </View>
              )}
            />
            {photos.length > 1 ? (
              <View style={styles.dots} pointerEvents="none">
                {photos.map((item, i) => (
                  <View key={String(item?.id ?? i)} style={[styles.dot, i === page && styles.dotOn]} />
                ))}
              </View>
            ) : null}
            <Text style={styles.count}>{`${page + 1} / ${photos.length}`}</Text>
          </View>
        ) : null}
      </SafeAreaView>
    </Modal>
  );
};

export default PhotoViewer;
