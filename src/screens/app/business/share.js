import React, { useState } from 'react';
import { View, Text, Image, TextInput, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MIcon from '../../../components/svgs';
import { normalize } from '../../../assets/deviceInfo/normalize';
import { EMOTIONS } from '../../../constants/emotions/data';
import { launchImageLibrary } from 'react-native-image-picker';
import { PHOTO_OPTIONS } from '../../../utils/pickImage';
import { PageHeader, PrimaryButton, SaveError, SuccessModal, ToggleRow } from '../profile/parts';
import { GALLERY, cycleAsset } from './register/data';
import { useCreateReviewMutation, useGetEmotionsQuery } from '../../../state/api';
import { logActionError } from '../../../state/api/useActions';
import { nameOf, numericId } from '../../../state/reads/shape';
import { useT } from '../../../locales/useT';
import styles from './owner/styles';

const hotel = require('../../../assets/images/home/hotel.png');

const emotionStyle = (on, color) => [
  styles.emotion,
  on && { backgroundColor: color, borderColor: color },
];

// The server's emotions in the built-in look, matched by position as in the
// settings Emotions screen. Until they load the built-in set shows, and
// can't be sent: only the server's ids are known to it.
// The server's emotions with the app's icons, matched by position (the
// server sends no icon names that match ours).
export const useEmotionChoices = () => {
  const { data } = useGetEmotionsQuery();
  if (!data?.length) return { list: EMOTIONS, ready: false };
  return {
    ready: true,
    list: data.map((item, index) => {
      const look = EMOTIONS[index % EMOTIONS.length];
      return { ...look, id: item.id, title: nameOf(item) || look.title };
    }),
  };
};

// Opened from a place page with { entityType, entityId, name, cover }: the
// emotions go to the server as a review (POST /reviews). Without an id (the
// sample place) nothing is sent, as before.
const ShareEmotionsScreen = ({ navigation, route }) => {
  const t = useT();
  const params = route.params || {};
  const entityId = numericId(params.entityId);
  const real = Boolean(entityId && params.entityType);
  const name = params.name || 'Բիզնես';
  const photo = params.cover || (real ? null : hotel);
  const choices = useEmotionChoices();
  const emotions = real ? choices.list : EMOTIONS;
  const [createReview] = useCreateReviewMutation();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  // Sample mode cycles bundled pictures; real mode a picked photo, which is
  // uploaded with the review.
  const [extra, setExtra] = useState(null);
  const [picked, setPicked] = useState(() => new Set());
  const [note, setNote] = useState('');
  const [pub, setPub] = useState(true);
  const [done, setDone] = useState(false);

  const pickPhoto = async () => {
    if (!real) {
      setExtra(cycleAsset(extra, GALLERY));
      return;
    }
    try {
      const result = await launchImageLibrary(PHOTO_OPTIONS);
      const asset = result.assets?.[0];
      if (asset?.uri) setExtra({ uri: asset.uri, type: asset.type, fileName: asset.fileName });
    } catch (pickError) {
      logActionError('review photo', pickError);
    }
  };

  const send = async () => {
    if (!real) {
      setDone(true);
      return;
    }
    if (sending) return;
    if (!choices.ready) {
      setError({});
      return;
    }
    setSending(true);
    setError(null);
    try {
      await createReview({
        entityType: params.entityType,
        entityId,
        emotionIds: [...picked],
        text: note,
        isPublic: pub,
        image: extra,
      }).unwrap();
      setDone(true);
    } catch (sendError) {
      logActionError('review', sendError);
      setError(sendError);
    } finally {
      setSending(false);
    }
  };

  const toggle = id => {
    setPicked(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else if (next.size < 3) {
        next.add(id);
      }
      return next;
    });
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <PageHeader title={name} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.pad} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>{t('Կիսվել էմոցիաներով')}</Text>
        <View style={styles.sharePhotos}>
          <View style={styles.sharePhoto}>
            {photo ? <Image source={photo} style={styles.shareFill} /> : null}
          </View>
          <TouchableOpacity
            style={styles.sharePhoto}
            onPress={pickPhoto}
            accessibilityRole="button"
            accessibilityLabel={t('Ավելացնել լուսանկար')}
          >
            {extra ? (
              <Image source={extra.uri ? { uri: extra.uri } : extra} style={styles.shareFill} />
            ) : (
              <Text style={styles.plus}>+</Text>
            )}
          </TouchableOpacity>
        </View>
        <Text style={styles.section}>{t('Ի՞նչ զգացիք այստեղ')}</Text>
        <View style={styles.emotions}>
          {emotions.map(item => {
            const on = picked.has(item.id);
            return (
              <TouchableOpacity
                key={item.id}
                style={emotionStyle(on, item.backgroundColor)}
                onPress={() => toggle(item.id)}
              >
                <MIcon
                  name={item.icon}
                  width={normalize(20)}
                  height={normalize(20)}
                  color={on ? item.color : '#7B7B7B'}
                />
              </TouchableOpacity>
            );
          })}
        </View>
        <View style={styles.area}>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder={t('Գրեք մի քանի բառ')}
            placeholderTextColor="#B5B5B5"
            multiline
            style={styles.areaInput}
          />
        </View>
        <ToggleRow label="Հրապարակային" value={pub} onValueChange={setPub} />
        <View style={styles.gap} />
        <PrimaryButton
          label="Կիսվել"
          disabled={!picked.size || sending}
          onPress={send}
        />
        <SaveError error={error} />
      </ScrollView>
      <SuccessModal
        visible={done}
        title="Հիանալի է"
        message="Դուք կիսվեցիք ձեր զգացողություններով, շարունակեք նման տեմպով"
        onClose={() => {
          setDone(false);
          navigation.goBack();
        }}
      />
    </SafeAreaView>
  );
};

export default ShareEmotionsScreen;
