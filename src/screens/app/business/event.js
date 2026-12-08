import React, { useState } from 'react';
import { Image, ScrollView, Share, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRoute } from '@react-navigation/native';
import { normalize } from '../../../assets/deviceInfo/normalize';
import MIcon from '../../../components/svgs';
import { ICON_NAMES } from '../../../components/svgs/icon_names';
import { useT } from '../../../locales/useT';
import {
  FireIcon,
  HeartFillIcon,
  InviteIcon,
  JoinIcon,
  LeafIcon,
  MoreIcon,
} from '../home/icons';
import { MediaOverlays } from '../home';
import homeStyles from '../home/styles';
import { PhoneIcon, PinIcon, WebIcon } from './icons';
import styles from './styles';

const HIT_SLOP = { top: 10, bottom: 10, left: 10, right: 10 };

const EventDetailsScreen = ({ navigation }) => {
  const t = useT();
  const post = useRoute().params?.post || {};
  const [open, setOpen] = useState(false);
  const reactors = post.reactors || [];
  const description =
    post.details ||
    'Scorpions-ը գալիս է Երևան: Լեգենդար Scorpions ռոք խումբը պատրաստվում է ներկայացնել իր հայտնի հիթերը կենդանի կատարմամբ:';
  const share = () => {
    Share.share({
      message: [post.author, description, post.date, post.time, post.location, post.price]
        .filter(Boolean)
        .join('\n'),
    }).catch(() => {});
  };

  const rows = [
    post.location ? { key: 'location', icon: <PinIcon />, text: t(post.location), bold: true } : null,
    post.phone ? { key: 'phone', icon: <PhoneIcon />, text: post.phone } : null,
    post.website ? { key: 'website', icon: <WebIcon />, text: post.website, bold: true } : null,
  ].filter(Boolean);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity
          style={[styles.headerSide, styles.headerLeft]}
          delayPressIn={0}
          onPress={() => navigation.goBack()}
        >
          <MIcon name={ICON_NAMES.ARROWS.BACK} width={normalize(24)} height={normalize(24)} />
        </TouchableOpacity>
        <View style={styles.eventHeaderTitle}>
          {post.logo ? <Image source={post.logo} style={styles.eventHeaderLogo} /> : null}
          <Text style={styles.headerTitle}>{t(post.author || 'Scorpions')}</Text>
        </View>
        <TouchableOpacity style={[styles.headerSide, styles.headerRight]} onPress={share}>
          <MoreIcon />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={homeStyles.media}>
          {post.media ? (
            <Image source={post.media} style={homeStyles.mediaFill} resizeMode="cover" />
          ) : null}
          <MediaOverlays item={{ ...post, type: 'event', reactors }} showPills />
        </View>
        <View style={styles.eventActions}>
          <View style={styles.eventEmotions}>
            <LeafIcon />
            <FireIcon />
            <HeartFillIcon />
          </View>
          <View style={styles.eventActionsRight}>
            <TouchableOpacity
              activeOpacity={0.7}
              delayPressIn={0}
              hitSlop={HIT_SLOP}
              onPress={share}
            >
              <InviteIcon />
            </TouchableOpacity>
            <View style={styles.countChip}>
              <JoinIcon dark />
              <Text style={styles.countLabel}>{t(post.actionLabel || 'Միանում եմ')}</Text>
              <View style={styles.countDivider} />
              <Text style={styles.countValue}>{post.count || '2640'}</Text>
            </View>
          </View>
        </View>
        <View style={styles.eventBody}>
          <View>
            <Text style={homeStyles.description} numberOfLines={open ? undefined : 6}>
              {t(description)}
            </Text>
            <TouchableOpacity onPress={() => setOpen(value => !value)}>
              <Text style={styles.more}>{open ? t('փակել') : t('more')}</Text>
            </TouchableOpacity>
          </View>
          {rows.map(row => (
            <View key={row.key} style={styles.eventInfoRow}>
              <View style={styles.eventInfoIcon}>{row.icon}</View>
              <Text style={[styles.eventInfoText, row.bold && styles.eventInfoTextBold]}>
                {row.text}
              </Text>
            </View>
          ))}
          {post.price ? <Text style={styles.price}>{post.price}</Text> : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default EventDetailsScreen;
