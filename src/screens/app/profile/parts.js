import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Pressable,
  Image,
  ScrollView,
  Switch,
  Modal,
  Keyboard,
  Platform,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import MIcon from '../../../components/svgs';
import { ICON_NAMES } from '../../../components/svgs/icon_names';
import { normalize } from '../../../assets/deviceInfo/normalize';
import { FireIcon, HeartFillIcon, LeafIcon } from '../home/icons';
import {
  CheckCircleIcon,
  ChevronRight,
  CloseIcon,
  PinIcon,
  SparkleIcon,
} from './icons';
import { EmotionMarks as ServiceMarks } from '../services/parts';
import styles from './styles';
import { useT } from '../../../locales/useT';

export const Screen = ({ children, scroll, footer, edges = ['top'] }) => (
  <SafeAreaView style={styles.screen} edges={edges}>
    {scroll ? (
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
    ) : (
      <View style={styles.flex}>{children}</View>
    )}
    {footer}
  </SafeAreaView>
);

export const PageHeader = ({ title, onBack, right }) => {
  const t = useT();
  return (
  <View>
    <View style={styles.pageHeader}>
      <TouchableOpacity
        onPress={onBack}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        style={styles.iconBtn}
      >
        <MIcon name={ICON_NAMES.ARROWS.BACK} width={normalize(20)} height={normalize(20)} />
      </TouchableOpacity>
      {React.isValidElement(title) ? (
        <View style={styles.pageTitleBox}>{title}</View>
      ) : (
        <Text style={styles.pageTitle} numberOfLines={1}>
          {typeof title === 'string' ? t(title) : title}
        </Text>
      )}
      {right || <View style={styles.iconBtn} />}
    </View>
  </View>
  );
};

// Shown when a profile list has no rows (or no search matches).
export const EmptyList = ({ title, text }) => {
  const t = useT();
  return (
    <View style={styles.emptyList}>
      <Text style={styles.emptyListTitle}>{t(title)}</Text>
      {text ? <Text style={styles.emptyListText}>{t(text)}</Text> : null}
    </View>
  );
};

export const SearchField = ({ value, onChangeText, style }) => {
  const t = useT();
  return (
  <View style={[styles.searchBox, style]}>
    <MIcon
      name={ICON_NAMES.SEARCH}
      width={normalize(18)}
      height={normalize(18)}
      color="#B2B2B2"
    />
    <TextInput
      value={value}
      onChangeText={onChangeText}
      style={styles.searchInput}
      placeholder={t('Որոնել')}
      returnKeyType="search"
    />
  </View>
  );
};

export const SegmentTabs = ({ tabs, active, onChange }) => {
  const t = useT();
  const index = Math.max(
    0,
    tabs.findIndex(tab => tab.key === active),
  );
  return (
    <View style={styles.segments}>
      <View style={styles.segmentRow}>
        {tabs.map(tab => {
          const on = tab.key === active;
          return (
            <TouchableOpacity
              key={tab.key}
              style={styles.segmentBtn}
              onPress={() => onChange(tab.key)}
              activeOpacity={0.7}
            >
              <Text style={[styles.segmentLabel, on && styles.segmentLabelOn]}>
                {t(tab.label)}
              </Text>
              {tab.badge ? (
                <View style={styles.countBubble}>
                  <Text style={styles.countBubbleText}>{tab.badge}</Text>
                </View>
              ) : null}
            </TouchableOpacity>
          );
        })}
      </View>
      <View style={styles.segmentTrack}>
        <View style={[styles.segmentThumb, index === 1 && styles.segmentThumbSecond]} />
      </View>
    </View>
  );
};

export const Avatar = ({ source, size, style }) => {
  const box = {
    width: size,
    height: size,
    borderRadius: size / 2,
    backgroundColor: '#E6E6E6',
  };
  if (!source) {
    return <View style={[box, style]} />;
  }
  return <Image source={source} style={[box, style]} />;
};

export const EmotionMarks = ({ size = 12 }) => (
  <View style={styles.emotionRow}>
    <LeafIcon width={normalize(size)} height={normalize(size)} />
    <FireIcon width={normalize(size)} height={normalize(size)} />
    <HeartFillIcon width={normalize(size)} height={normalize(size * 0.875)} />
  </View>
);

export const MemoryGrid = ({ items, onPress }) => (
  <View style={styles.memoryGrid}>
    {items.map(item => (
      <TouchableOpacity
        key={item.id}
        style={styles.memoryCard}
        activeOpacity={0.85}
        onPress={() => onPress?.(item)}
      >
        {item.image ? (
          <Image source={item.image} style={styles.memoryPhoto} />
        ) : (
          <View style={styles.memoryPhoto} />
        )}
        <View style={styles.memoryMeta}>
          {item.emotionIds ? (
            <ServiceMarks ids={item.emotionIds} size={12} />
          ) : (
            <EmotionMarks size={12} />
          )}
          <View style={styles.cityRow}>
            <PinIcon size={10} color="#979797" />
            <Text style={styles.memoryCity}>{item.city}</Text>
          </View>
        </View>
        <View style={styles.memoryPlace}>
          {item.logo ? (
            <Image source={item.logo} style={styles.memoryLogo} />
          ) : (
            <View style={styles.memoryLogo} />
          )}
          <Text style={styles.memoryPlaceText} numberOfLines={1}>
            {item.place}
          </Text>
        </View>
      </TouchableOpacity>
    ))}
  </View>
);

export const StatRow = ({ fire, leaf, heart }) => (
  <View style={styles.stats}>
    <View style={styles.stat}>
      <FireIcon width={normalize(24)} height={normalize(24)} />
      <Text style={styles.statValue}>{fire}</Text>
    </View>
    <View style={styles.statDivider} />
    <View style={styles.stat}>
      <LeafIcon width={normalize(24)} height={normalize(24)} />
      <Text style={styles.statValue}>{leaf}</Text>
    </View>
    <View style={styles.statDivider} />
    <View style={styles.stat}>
      <HeartFillIcon width={normalize(24)} height={normalize(21)} />
      <Text style={styles.statValue}>{heart}</Text>
    </View>
  </View>
);

const sheetBottom = inset => ({
  paddingBottom: normalize(20) + inset,
});

const keyboardPad = height => (height > 0 ? { paddingBottom: height } : null);

export const BottomSheet = ({ visible, onClose, children, style }) => {
  const insets = useSafeAreaInsets();
  const [keyboard, setKeyboard] = useState(0);

  useEffect(() => {
    if (!visible) {
      setKeyboard(0);
      return undefined;
    }
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvent, event => {
      setKeyboard(event.endCoordinates.height);
    });
    const hide = Keyboard.addListener(hideEvent, () => setKeyboard(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, [visible]);

  if (!visible) {
    return null;
  }

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={[styles.overlay, keyboardPad(keyboard)]}>
        <Pressable style={styles.dim} onPress={onClose} />
        <View style={[styles.sheet, sheetBottom(insets.bottom), style]}>
          <View style={styles.handle} />
          {children}
        </View>
      </View>
    </Modal>
  );
};

export const SheetAction = ({ icon, label, danger, onPress }) => {
  const t = useT();
  return (
    <TouchableOpacity style={styles.sheetAction} onPress={onPress} activeOpacity={0.7}>
      {icon}
      <Text style={[styles.sheetLabel, danger && styles.danger]}>{t(label)}</Text>
    </TouchableOpacity>
  );
};

export const SuccessModal = ({ visible, title, message, onClose }) => {
  const t = useT();
  if (!visible) {
    return null;
  }
  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.dialogWrap}>
        <Pressable style={styles.dialogDim} onPress={onClose} />
        <View style={styles.dialog}>
          <TouchableOpacity style={styles.dialogClose} onPress={onClose}>
            <CloseIcon />
          </TouchableOpacity>
          <CheckCircleIcon />
          <Text style={styles.dialogTitle}>{t(title)}</Text>
          {message ? <Text style={styles.dialogBody}>{t(message)}</Text> : null}
        </View>
      </View>
    </Modal>
  );
};

export const CenterCard = ({ visible, onClose, children }) => {
  if (!visible) {
    return null;
  }
  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.dialogWrap}>
        <Pressable style={styles.dialogDim} onPress={onClose} />
        <View style={styles.dialog}>{children}</View>
      </View>
    </Modal>
  );
};

// Bars are scaled to the largest value (at least 40, the sample scale), so
// server counts above 40 still fit the track.
const barFill = (value, color, top) => [
  styles.barFill,
  { width: `${(Number(value) / top) * 100}%`, backgroundColor: color },
];

// `onSeeAll`: adds "Տեսնել բոլորին" under the bars (the place page opens
// Who reacted with it).
export const EmotionSheet = ({ visible, onClose, score = '', emotions, onSeeAll }) => {
  const t = useT();
  const bars = (Array.isArray(emotions) ? emotions : []).filter(
    item => item.value != null && item.value !== '',
  );
  const top = Math.max(40, ...bars.map(bar => Number(bar.value) || 0));
  return (
  <BottomSheet visible={visible} onClose={onClose}>
    <View style={styles.emotionHead}>
      {score ? (
        <View style={styles.emotionScore}>
          <SparkleIcon />
          <Text style={styles.emotionScoreText}>{score}</Text>
        </View>
      ) : null}
      <Text style={styles.emotionTitle}>{t('Էմոցիաներ')}</Text>
    </View>
    {bars.map(bar => (
      <View key={bar.id} style={styles.barRow}>
        <MIcon name={bar.icon} width={normalize(18)} height={normalize(18)} color={bar.color} />
        <View style={styles.barTrack}>
          <View style={barFill(bar.value, bar.color, top)} />
        </View>
        <Text style={styles.barValue}>{bar.value ?? ''}</Text>
      </View>
    ))}
    {onSeeAll ? (
      <TouchableOpacity
        testID="emotions-see-all"
        style={styles.seeAll}
        onPress={onSeeAll}
        activeOpacity={0.7}
        hitSlop={8}
      >
        <Text style={styles.seeAllText}>{t('Տեսնել բոլորին')}</Text>
      </TouchableOpacity>
    ) : null}
  </BottomSheet>
  );
};

export const PrimaryButton = ({ label, onPress, disabled, style }) => {
  const t = useT();
  return (
  <TouchableOpacity
    style={[styles.primary, disabled && styles.primaryDisabled, style]}
    onPress={onPress}
    disabled={disabled}
    activeOpacity={0.85}
  >
    <Text style={[styles.primaryText, disabled && styles.primaryTextDisabled]}>{t(label)}</Text>
  </TouchableOpacity>
  );
};

// With `status`, the row only states something (no chevron, no tap).
export const SettingRow = ({ icon, label, onPress, danger, labelStyle, status }) => {
  const t = useT();
  const informative = status != null;
  return (
  <TouchableOpacity
    style={styles.settingRow}
    onPress={informative ? undefined : onPress}
    disabled={informative}
    activeOpacity={0.7}
  >
    <View style={styles.settingLeft}>
      {icon}
      <Text style={[styles.settingLabel, danger && styles.danger, labelStyle]}>{t(label)}</Text>
    </View>
    {informative ? (
      <Text style={styles.settingStatus}>{t(status)}</Text>
    ) : danger ? null : (
      <ChevronRight />
    )}
  </TouchableOpacity>
  );
};

export const ToggleRow = ({ label, value, onValueChange }) => {
  const t = useT();
  return (
  <View style={styles.toggleRow}>
    <Text style={styles.settingLabel}>{t(label)}</Text>
    <Switch
      value={value}
      onValueChange={onValueChange}
      trackColor={{ false: '#E5E5E5', true: '#FF8700' }}
      thumbColor="#FFFFFF"
    />
  </View>
  );
};

export const Field = ({
  label,
  value,
  onChangeText,
  onPress,
  icon,
  secure,
  right,
  editable = true,
}) => {
  const t = useT();
  return (
  <View style={styles.field}>
    {label ? <Text style={styles.fieldLabel}>{t(label)}</Text> : null}
    <TouchableOpacity
      activeOpacity={onPress ? 0.7 : 1}
      onPress={onPress}
      style={styles.fieldBox}
    >
      {onPress || !editable ? (
        <Text style={styles.fieldValue}>{value}</Text>
      ) : (
        <TextInput
          value={value}
          onChangeText={onChangeText}
          style={styles.fieldInput}
          secureTextEntry={secure}
          autoCapitalize="none"
        />
      )}
      {icon}
      {right}
    </TouchableOpacity>
  </View>
  );
};

const SAVE_FAILED = 'Չհաջողվեց պահպանել';

// The line under a failed save: the server's own message when it refused the
// request (a wrong current password, a field it rejected), otherwise a plain
// "couldn't save". 401/403 are session problems the form can't fix.
export const saveErrorText = (error, t) => {
  const status = error?.status;
  // nginx refuses uploads over its size limit before the app server sees them.
  if (status === 413) return t('Լուսանկարը չափազանց մեծ է');
  const refused =
    typeof status === 'number' && status >= 400 && status < 500 && status !== 401 && status !== 403;
  return refused && error.message ? error.message : t(SAVE_FAILED);
};

// `error` is the normalized request error, or {} for a save the app couldn't
// send at all (the server's lists aren't loaded).
export const SaveError = ({ error, style }) => {
  const t = useT();
  if (!error) return null;
  return (
    <Text style={[styles.errorText, style]} accessibilityRole="alert" accessibilityLiveRegion="polite">
      {saveErrorText(error, t)}
    </Text>
  );
};
