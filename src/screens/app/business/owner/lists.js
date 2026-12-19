import React, { useMemo, useRef, useState } from 'react';
import { View, Text, Image, TextInput, TouchableOpacity, ScrollView, Share } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PageHeader, PrimaryButton, BottomSheet, SheetAction, SaveError } from '../../profile/parts';
import { PencilIcon, ShareIcon, TrashIcon } from '../../profile/icons';
import { GALLERY, cycleAsset } from '../register/data';
import { CategorySheet, RegField } from '../register/parts';
import { saveOwnerLists, useOwnerLists } from './store';
import styles from './styles';
import { useLanguage, useT } from '../../../../locales/useT';
import LoadState, { loadProps } from '../../../../components/loadState';
import { usePlaceItems } from '../tabs';
import {
  useCreateItemMutation,
  useCreateSectionMutation,
  useDeleteItemMutation,
  useDeleteSectionMutation,
  useGetPlaceSectionsQuery,
  useUpdateItemMutation,
} from '../../../../state/api';
import { formatPrice, groupItems, mapItem, mapSection } from '../../../../state/api/content';
import { logActionError, useRequest } from '../../../../state/api/useActions';
import { imageSource } from '../../../../state/reads/shape';
import pickImage from '../../../../utils/pickImage';


const LocalListPane = ({ navigation }) => {
  const t = useT();
  const lists = useOwnerLists();
  return (
    <View>
      {lists.length ? (
        <View style={styles.block}>
          <PrimaryButton label="Ավելացնել" onPress={() => navigation.navigate('OwnerListForm')} />
        </View>
      ) : (
        <TouchableOpacity style={styles.drop} onPress={() => navigation.navigate('OwnerListForm')}>
          <Text style={styles.plus}>+</Text>
          <Text style={styles.hint}>{t('Ավելացնել առաջարկ')}</Text>
        </TouchableOpacity>
      )}
      {lists.map(item => (
        <TouchableOpacity
          key={item.id}
          style={styles.card}
          activeOpacity={0.85}
          onPress={() => navigation.navigate('OwnerListDetail', { id: item.id })}
        >
          {item.image ? <Image source={item.image} style={styles.cover} /> : <View style={styles.cover} />}
          <View style={styles.cardBody}>
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.body} numberOfLines={3}>{item.description}</Text>
            <View style={styles.row}>
              <Text style={styles.price}>{item.price}</Text>
              <Text style={styles.meta}>{item.views ? `${item.views} ${t('դիտում')}` : ''}</Text>
            </View>
          </View>
        </TouchableOpacity>
      ))}
    </View>
  );
};

const LocalListForm = ({ navigation, route }) => {
  const t = useT();
  const lists = useOwnerLists();
  const current = lists.find(item => item.id === route.params?.id);
  const [image, setImage] = useState(current?.image || null);
  const [title, setTitle] = useState(current?.title || '');
  const [description, setDescription] = useState(current?.description || '');
  const [price, setPrice] = useState(current?.price || '');

  const save = () => {
    const next = {
      id: current?.id || `list-${Date.now()}`,
      title: title.trim(),
      description,
      price,
      image,
      views: current?.views || '0',
      comments: current?.comments || '0',
    };
    const items = current
      ? lists.map(item => (item.id === current.id ? next : item))
      : [next, ...lists];
    saveOwnerLists(items);
    navigation.goBack();
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <PageHeader
        title={current ? 'Խմբագրել' : 'Ավելացնել առաջարկ'}
        onBack={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={styles.pad} keyboardShouldPersistTaps="handled">
        <TouchableOpacity style={styles.hero} onPress={() => setImage(cycleAsset(image, GALLERY))}>
          {image ? <Image source={image} style={styles.heroFill} /> : <Text style={styles.plus}>+</Text>}
        </TouchableOpacity>
        <View style={styles.block}>
          <RegField label="Անվանում" value={title} onChangeText={setTitle} />
          <Text style={styles.label}>{t('Նկարագրություն')}</Text>
          <View style={styles.area}>
            <TextInput value={description} onChangeText={setDescription} multiline style={styles.areaInput} />
          </View>
          <RegField label="Գին" value={price} onChangeText={setPrice} />
          <PrimaryButton label="Պահպանել" disabled={!title.trim()} onPress={save} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const LocalListDetail = ({ navigation, route }) => {
  const t = useT();
  const lists = useOwnerLists();
  const item = lists.find(entry => entry.id === route.params?.id);
  const [menu, setMenu] = useState(false);
  const [confirm, setConfirm] = useState(false);
  if (!item) {
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <PageHeader title="Առաջարկ" onBack={() => navigation.goBack()} />
      </SafeAreaView>
    );
  }
  const remove = () => {
    saveOwnerLists(lists.filter(entry => entry.id !== item.id));
    navigation.goBack();
  };
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <PageHeader
        title={item.title}
        onBack={() => navigation.goBack()}
        right={
          <TouchableOpacity onPress={() => setMenu(true)}>
            <Text style={styles.title}>•••</Text>
          </TouchableOpacity>
        }
      />
      <ScrollView>
        {item.image ? <Image source={item.image} style={styles.hero} /> : <View style={styles.hero} />}
        <View style={styles.block}>
          <Text style={styles.body}>{item.description}</Text>
          <Text style={styles.price}>{item.price}</Text>
          <Text style={styles.meta}>
            {[item.views && `${item.views} ${t('դիտում')}`, item.comments && `${item.comments} ${t('մեկնաբանություն')}`]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
      </ScrollView>
      <BottomSheet visible={menu} onClose={() => setMenu(false)}>
        <SheetAction
          icon={<PencilIcon />}
          label="Խմբագրել"
          onPress={() => {
            setMenu(false);
            navigation.navigate('OwnerListForm', { id: item.id });
          }}
        />
        <SheetAction
          icon={<ShareIcon />}
          label="Կիսվել"
          onPress={() => {
            setMenu(false);
            Share.share({ message: [item.title, item.price].filter(Boolean).join('\n') }).catch(() => {});
          }}
        />
        <SheetAction
          icon={<TrashIcon />}
          label="Ջնջել"
          danger
          onPress={() => {
            setMenu(false);
            setConfirm(true);
          }}
        />
      </BottomSheet>
      <BottomSheet visible={confirm} onClose={() => setConfirm(false)}>
        <Text style={styles.sheetText}>{t('Ջնջե՞լ լիստ-ի առաջարկը: Այս գործողությունը հնարավոր չի լինի հետարկել:')}</Text>
        <View style={styles.gap} />
        <PrimaryButton label="Ջնջել" onPress={remove} />
      </BottomSheet>
    </SafeAreaView>
  );
};


// ---- A server place's items (Phase 5) and sections (Phase 6) ----
// The pane lists /places/{id}/items, grouped under the place's sections
// (/place-sections), as the visitor's List tab shows them; the form sends
// POST or PUT (multipart, a guessed body: CreateItemMultipartDto lists only
// `image`); the detail deletes. Figma has no owner sections UI: the chips
// reuse the owner screens' chip style.

const usePlaceSections = placeId => {
  const lang = useLanguage();
  const query = useGetPlaceSectionsQuery(placeId, { skip: !placeId });
  const sections = useMemo(
    () => (query.currentData || []).map(item => mapSection(item, lang)).filter(item => item.id != null),
    [query.currentData, lang],
  );
  return sections;
};

// The sections row: a chip per section (tap to delete it) and one to add.
const SectionChips = ({ placeId, sections }) => {
  const t = useT();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [removing, setRemoving] = useState(null);
  const [createSection] = useCreateSectionMutation();
  const [deleteSection] = useDeleteSectionMutation();
  const create = useRequest(createSection, 'section create');
  const remove = useRequest(deleteSection, 'section delete');

  const closeAdd = () => {
    setAdding(false);
    setName('');
  };

  return (
    <View>
      <Text style={styles.section}>{t('Բաժիններ')}</Text>
      <View style={styles.chips}>
        {sections.map(section => (
          <TouchableOpacity
            key={section.id}
            style={styles.chip}
            onPress={() => setRemoving(section)}
            accessibilityRole="button"
          >
            <Text style={styles.chipText}>{section.name}</Text>
          </TouchableOpacity>
        ))}
        <TouchableOpacity style={styles.chip} onPress={() => setAdding(true)} testID="section-add">
          <Text style={styles.chipText}>{`+ ${t('Բաժին')}`}</Text>
        </TouchableOpacity>
      </View>
      <BottomSheet visible={adding} onClose={closeAdd}>
        <RegField label="Բաժնի անվանում" value={name} onChangeText={setName} placeholder="Օր.՝ Աղցաններ" />
        <View style={styles.gap} />
        <SaveError error={create.error} />
        <PrimaryButton
          label="Ավելացնել"
          disabled={!name.trim() || create.busy}
          onPress={async () => {
            if (await create.run({ placeId, name: name.trim() })) closeAdd();
          }}
        />
      </BottomSheet>
      <BottomSheet visible={removing != null} onClose={() => setRemoving(null)}>
        <Text style={styles.sheetText}>
          {t('Ջնջե՞լ «{name}» բաժինը:').replace('{name}', removing?.name || '')}
        </Text>
        <View style={styles.gap} />
        <SaveError error={remove.error} />
        <PrimaryButton
          label="Ջնջել"
          disabled={remove.busy}
          onPress={async () => {
            if (await remove.run({ placeId, sectionId: removing.id })) setRemoving(null);
          }}
        />
      </BottomSheet>
    </View>
  );
};

const ServerListPane = ({ navigation, placeId }) => {
  const t = useT();
  const lang = useLanguage();
  const list = usePlaceItems(placeId, true);
  const sections = usePlaceSections(placeId);
  const items = useMemo(() => list.items.map(item => mapItem(item, lang)).filter(item => item.id != null), [list.items, lang]);
  const groups = useMemo(() => groupItems(sections, items), [sections, items]);
  const state = loadProps(list);
  const add = () => navigation.navigate('OwnerListForm', { placeId });
  return (
    <View>
      {items.length ? (
        <View style={styles.block}>
          <PrimaryButton label="Ավելացնել" onPress={add} />
        </View>
      ) : (
        <TouchableOpacity style={styles.drop} onPress={add}>
          <Text style={styles.plus}>+</Text>
          <Text style={styles.hint}>{t('Ավելացնել առաջարկ')}</Text>
        </TouchableOpacity>
      )}
      <View style={styles.block}>
        <SectionChips placeId={placeId} sections={sections} />
      </View>
      {groups.map(group => (
        <View key={group.section?.id ?? 'rest'}>
          {group.section?.name ? (
            <Text style={[styles.section, styles.groupTitle]}>{group.section.name}</Text>
          ) : null}
          {group.items.map(item => (
        <TouchableOpacity
          key={item.id}
          style={styles.card}
          activeOpacity={0.85}
          onPress={() => navigation.navigate('OwnerListDetail', { placeId, item })}
        >
          {item.image ? <Image source={item.image} style={styles.cover} /> : <View style={styles.cover} />}
          <View style={styles.cardBody}>
            <Text style={styles.title}>{item.name}</Text>
            {item.description ? <Text style={styles.body} numberOfLines={3}>{item.description}</Text> : null}
            <View style={styles.row}>
              <Text style={styles.price}>{formatPrice(item.price)}</Text>
            </View>
          </View>
        </TouchableOpacity>
          ))}
        </View>
      ))}
      {!items.length && (state.loading || state.error) ? <LoadState {...state} /> : null}
    </View>
  );
};

const ServerListForm = ({ navigation, route }) => {
  const t = useT();
  const { placeId, item: current } = route.params;
  const [image, setImage] = useState(current?.image || null);
  const [title, setTitle] = useState(current?.name || '');
  const [description, setDescription] = useState(current?.description || '');
  const [price, setPrice] = useState(current?.price == null ? '' : String(current.price));
  const sections = usePlaceSections(placeId);
  const [sectionId, setSectionId] = useState(current?.sectionId ?? route.params?.sectionId ?? null);
  const [sectionOpen, setSectionOpen] = useState(false);
  const section = sections.find(item => String(item.id) === String(sectionId));
  const [createItem] = useCreateItemMutation();
  const [updateItem] = useUpdateItemMutation();
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const save = async () => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    const body = { placeId, name: title, description, price, image, sectionId };
    try {
      if (current) await updateItem({ ...body, itemId: current.id }).unwrap();
      else await createItem(body).unwrap();
      navigation.goBack();
    } catch (saveError) {
      logActionError(current ? 'item update' : 'item create', saveError);
      setError(saveError);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <PageHeader title={current ? 'Խմբագրել' : 'Ավելացնել առաջարկ'} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.pad} keyboardShouldPersistTaps="handled">
        <TouchableOpacity
          style={styles.hero}
          onPress={async () => {
            try {
              const picture = await pickImage();
              if (picture) setImage(picture);
            } catch (pickError) {
              logActionError('item image pick', pickError);
            }
          }}
        >
          {image ? <Image source={imageSource(image)} style={styles.heroFill} /> : <Text style={styles.plus}>+</Text>}
        </TouchableOpacity>
        <View style={styles.block}>
          <RegField label="Անվանում" value={title} onChangeText={setTitle} />
          <Text style={styles.label}>{t('Նկարագրություն')}</Text>
          <View style={styles.area}>
            <TextInput value={description} onChangeText={setDescription} multiline style={styles.areaInput} />
          </View>
          <RegField label="Գին" value={price} onChangeText={setPrice} keyboardType="numeric" />
          {sections.length ? (
            <RegField
              label="Բաժին"
              value={section?.name || ''}
              placeholder="Առանց բաժնի"
              onPress={() => setSectionOpen(true)}
            />
          ) : null}
          <SaveError error={error} />
          <PrimaryButton label="Պահպանել" disabled={!title.trim() || busy} onPress={save} />
        </View>
      </ScrollView>
      <CategorySheet
        visible={sectionOpen}
        items={sections}
        value={sectionId}
        onClose={() => setSectionOpen(false)}
        onSelect={item => {
          // Tapping the chosen section again leaves the item without one.
          setSectionId(String(item.id) === String(sectionId) ? null : item.id);
          setSectionOpen(false);
        }}
      />
    </SafeAreaView>
  );
};

const ServerListDetail = ({ navigation, route }) => {
  const t = useT();
  const { placeId, item } = route.params;
  const [menu, setMenu] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [deleteItem] = useDeleteItemMutation();
  const remove = useRequest(deleteItem, 'item delete');
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <PageHeader
        title={item.name}
        onBack={() => navigation.goBack()}
        right={
          <TouchableOpacity onPress={() => setMenu(true)}>
            <Text style={styles.title}>•••</Text>
          </TouchableOpacity>
        }
      />
      <ScrollView>
        {item.image ? <Image source={item.image} style={styles.hero} /> : <View style={styles.hero} />}
        <View style={styles.block}>
          {item.description ? <Text style={styles.body}>{item.description}</Text> : null}
          <Text style={styles.price}>{formatPrice(item.price)}</Text>
        </View>
      </ScrollView>
      <BottomSheet visible={menu} onClose={() => setMenu(false)}>
        <SheetAction
          icon={<PencilIcon />}
          label="Խմբագրել"
          onPress={() => {
            setMenu(false);
            navigation.navigate('OwnerListForm', { placeId, item });
          }}
        />
        <SheetAction
          icon={<ShareIcon />}
          label="Կիսվել"
          onPress={() => {
            setMenu(false);
            Share.share({ message: [item.name, formatPrice(item.price)].filter(Boolean).join('\n') }).catch(() => {});
          }}
        />
        <SheetAction
          icon={<TrashIcon />}
          label="Ջնջել"
          danger
          onPress={() => {
            setMenu(false);
            setConfirm(true);
          }}
        />
      </BottomSheet>
      <BottomSheet visible={confirm} onClose={() => setConfirm(false)}>
        <Text style={styles.sheetText}>{t('Ջնջե՞լ լիստ-ի առաջարկը: Այս գործողությունը հնարավոր չի լինի հետարկել:')}</Text>
        <View style={styles.gap} />
        <SaveError error={remove.error} />
        <PrimaryButton
          label="Ջնջել"
          disabled={remove.busy}
          onPress={async () => {
            if (await remove.run({ placeId, itemId: item.id })) {
              setConfirm(false);
              navigation.goBack();
            }
          }}
        />
      </BottomSheet>
    </SafeAreaView>
  );
};

export const ListPane = ({ navigation, placeId }) =>
  placeId ? <ServerListPane navigation={navigation} placeId={placeId} /> : <LocalListPane navigation={navigation} />;

export const ListFormScreen = props =>
  props.route.params?.placeId ? <ServerListForm {...props} /> : <LocalListForm {...props} />;

export const ListDetailScreen = props =>
  props.route.params?.placeId ? <ServerListDetail {...props} /> : <LocalListDetail {...props} />;
