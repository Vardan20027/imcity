import React, { useMemo, useState } from 'react';
import MapView, { Marker } from 'react-native-maps';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Linking,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { mapsUrl } from './mapsUrl';
import { mapTarget } from './region';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PageHeader } from '../profile/parts';
import { useProfile } from '../profile/data';
import { confirmMapPick } from '../business/mapPick';
import { normalize } from '../../../assets/deviceInfo/normalize';
import { COLORS, Fonts } from '../../../assets/rootStyles';
import { useT } from '../../../locales/useT';

export const openInMaps = (address, point) => {
  if (!address && !point) return;
  Linking.openURL(mapsUrl(address, undefined, point)).catch(() =>
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`).catch(() => {}),
  );
};

// A real map (react-native-maps: Apple Maps on iOS, Google Maps on Android).
// A marker shows only at coordinates the server gave; an address alone
// centres on its city (there is no geocoding). From the centre tab it shows
// the profile's city. Picking (the business form): tap the map to drop the
// pin and type the address, so both are real. → opens the phone's maps app.
const MapScreen = ({ navigation, route }) => {
  const t = useT();
  const profile = useProfile();
  const params = route.params || {};
  const picker = !!params.picker;
  const given = params.address || '';
  const target = useMemo(
    () => mapTarget({ latitude: params.latitude, longitude: params.longitude, address: given, city: profile.city }),
    [params.latitude, params.longitude, given, profile.city],
  );
  const [typed, setTyped] = useState(given);
  const [pin, setPin] = useState(target.marker);
  const marker = picker ? pin : target.marker;
  const address = picker ? typed.trim() : given || profile.city || '';
  const sub = picker || given ? 'Հասցե' : profile.city ? 'Քաղաք' : '';

  const go = () => {
    if (!address) return;
    if (picker) {
      confirmMapPick({ address, latitude: pin?.latitude, longitude: pin?.longitude });
      navigation.goBack();
    } else if (marker) {
      openInMaps(address, marker);
    } else {
      openInMaps(address);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <PageHeader title="Քարտեզ" onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView style={styles.body} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.map}>
          <MapView
            testID="map-view"
            style={StyleSheet.absoluteFill}
            initialRegion={target.region}
            onPress={picker ? event => setPin(event.nativeEvent.coordinate) : undefined}
          >
            {marker ? (
              <Marker
                testID="map-marker"
                coordinate={marker}
                draggable={picker}
                onDragEnd={picker ? event => setPin(event.nativeEvent.coordinate) : undefined}
                pinColor="#FF8700"
              />
            ) : null}
          </MapView>
          {picker && !pin ? (
            <View style={styles.hint} pointerEvents="none">
              <Text style={styles.hintText}>{t('Հպեք քարտեզին՝ նշելու համար')}</Text>
            </View>
          ) : null}
        </View>
        <View style={styles.bar}>
          <View style={styles.address}>
            {picker ? (
              <TextInput
                testID="map-address-input"
                style={styles.addressInput}
                value={typed}
                onChangeText={setTyped}
                placeholder={t('Նշեք հասցեն')}
                placeholderTextColor="#B5B5B5"
                returnKeyType="done"
                onSubmitEditing={go}
              />
            ) : address ? (
              <Text style={styles.addressText}>{t(address)}</Text>
            ) : null}
            {sub ? <Text style={styles.addressSub}>{t(sub)}</Text> : null}
          </View>
          {address ? (
            <TouchableOpacity testID="map-go" style={styles.go} onPress={go} activeOpacity={0.8}>
              <Text style={styles.goText}>→</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  body: {
    flex: 1,
  },
  map: {
    flex: 1,
    marginHorizontal: normalize(16),
    marginTop: normalize(12),
    borderRadius: normalize(16),
    overflow: 'hidden',
    backgroundColor: '#E7F0E4',
  },
  hint: {
    position: 'absolute',
    top: normalize(12),
    alignSelf: 'center',
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(6),
    borderRadius: normalize(12),
    backgroundColor: 'rgba(255,255,255,0.92)',
  },
  hintText: {
    fontFamily: Fonts.arm.regular,
    fontSize: normalize(12),
    color: COLORS.black[50],
  },
  bar: {
    marginHorizontal: normalize(16),
    marginVertical: normalize(16),
    minHeight: normalize(48),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  address: {
    flex: 1,
    marginRight: normalize(12),
  },
  addressText: {
    fontFamily: Fonts.arm.semi_bold,
    fontSize: normalize(14),
    color: COLORS.black[50],
  },
  addressInput: {
    paddingVertical: normalize(4),
    fontFamily: Fonts.arm.semi_bold,
    fontSize: normalize(14),
    color: COLORS.black[50],
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#C8C8C8',
  },
  addressSub: {
    marginTop: normalize(2),
    fontFamily: Fonts.arm.regular,
    fontSize: normalize(12),
    color: '#8E8C8C',
  },
  go: {
    width: normalize(36),
    height: normalize(36),
    borderRadius: normalize(18),
    backgroundColor: '#FF8700',
    alignItems: 'center',
    justifyContent: 'center',
  },
  goText: {
    color: COLORS.white,
    fontSize: normalize(18),
    fontFamily: Fonts.arm.semi_bold,
  },
});

export default MapScreen;
