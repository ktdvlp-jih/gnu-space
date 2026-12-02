import React, {useEffect, useMemo, useRef, useState} from 'react';
import {ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, TextInput, TouchableOpacity, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {signOut} from '../auth/session';
import {RouteIcon, SendIcon, SparkleIcon} from '../components/icons';
import {LoginForm} from '../components/LoginForm';
import {useBuildings} from '../hooks/useBuildings';
import {useRagStream} from '../hooks/useRagStream';
import {findMentionedBuildings} from '../lib/mentions';
import type {RootStackParamList} from '../navigation/types';
import {useAppStore} from '../store/useAppStore';
import {colors, fonts, radius, shadow} from '../theme/tokens';
import type {BuildingSummary} from '../types/building';
import {AppText} from '../ui/AppText';
import {BuildingPhoto} from '../ui/BuildingPhoto';
import {Glass} from '../ui/Glass';
import {PillButton} from '../ui/PillButton';
import {useFloatingInsets} from '../ui/useFloatingInsets';

const SUGGESTIONS = ['컴퓨터공학과 건물 어디야?', '학생회관은 어디에 있어?'];

interface Turn {
  q: string;
  a: string;
}

/** AI 캠퍼스 검색(시안): 대화형. 답변에 나온 건물은 카드와 길찾기 버튼으로 보여 준다. */
export function AISearchScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [question, setQuestion] = useState('');
  const [history, setHistory] = useState<Turn[]>([]);
  const token = useAppStore(s => s.authToken);
  const setRouteTargetId = useAppStore(s => s.setRouteTargetId);
  const setExploreMode = useAppStore(s => s.setExploreMode);
  const {data: buildings} = useBuildings();
  const {state, ask} = useRagStream();
  const streaming = state.status === 'streaming';
  const {top, tabBottom} = useFloatingInsets();
  const scroll = useRef<ScrollView>(null);

  const send = (text: string) => {
    const q = text.trim();
    if (!q || streaming) {
      return;
    }
    ask(q);
    setQuestion('');
  };

  // 스트림이 정상 완료되면 완성된 답변을 기록으로 옮긴다
  useEffect(() => {
    if (state.status === 'done' && state.answer) {
      setHistory(prev => [...prev, {q: state.question, a: state.answer}]);
    }
  }, [state.status, state.answer, state.question]);

  const route = (b: BuildingSummary) => {
    setRouteTargetId(b.id);
    setExploreMode('map');
    navigation.navigate('MainTabs', {screen: 'Explore'});
  };

  const live: Turn | null = streaming || state.status === 'error' ? {q: state.question, a: state.answer} : null;
  const turns = useMemo(() => (live ? [...history, live] : history), [history, live]);
  // 입력창(56) + 탭바 위 여백
  const inputBottom = tabBottom + 66 + 12;

  return (
    <KeyboardAvoidingView style={{flex: 1, backgroundColor: colors.bg}} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{paddingTop: top + 12, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'}}>
        <View style={{flexDirection: 'row', alignItems: 'center', gap: 10}}>
          <SparkleIcon size={26} color={colors.primary} />
          <AppText weight="extrabold" size={30} lh={38} accessibilityRole="header">
            AI 캠퍼스 검색
          </AppText>
        </View>
        {token ? (
          <TouchableOpacity onPress={signOut} accessibilityRole="button" style={{height: 44, justifyContent: 'center'}}>
            <AppText weight="bold" size={13} color={colors.primary}>
              로그아웃
            </AppText>
          </TouchableOpacity>
        ) : null}
      </View>

      {!token ? (
        <View style={[{margin: 16, padding: 20, borderRadius: radius.card, backgroundColor: colors.surface}, shadow.card]}>
          <LoginForm />
        </View>
      ) : (
        <>
          <ScrollView
            ref={scroll}
            onContentSizeChange={() => scroll.current?.scrollToEnd({animated: true})}
            contentContainerStyle={{padding: 16, gap: 12, paddingBottom: inputBottom + 72}}>
            {turns.length === 0 ? (
              <View style={{gap: 10}}>
                <AppText size={14} color={colors.textSub}>
                  캠퍼스 건물·학과 위치를 물어보세요.
                </AppText>
                <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 8}}>
                  {SUGGESTIONS.map(s => (
                    <TouchableOpacity
                      key={s}
                      onPress={() => send(s)}
                      accessibilityRole="button"
                      style={[{height: 44, paddingHorizontal: 16, borderRadius: radius.pill, backgroundColor: colors.surface, justifyContent: 'center'}, shadow.card]}>
                      <AppText weight="bold" size={14} color={colors.primary}>
                        {s}
                      </AppText>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            ) : null}
            {turns.map((t, i) => {
              const isLive = live !== null && i === turns.length - 1;
              const mentioned = isLive ? [] : findMentionedBuildings(t.a, buildings ?? []);
              return (
                <View key={i} style={{gap: 8}}>
                  <View style={{alignSelf: 'flex-end', maxWidth: '82%', paddingVertical: 12, paddingHorizontal: 16, backgroundColor: colors.primary, borderTopLeftRadius: 20, borderTopRightRadius: 20, borderBottomLeftRadius: 20, borderBottomRightRadius: 6}}>
                    <AppText weight="semibold" size={15} lh={22} color="#fff">
                      {t.q}
                    </AppText>
                  </View>
                  <View style={[{alignSelf: 'flex-start', maxWidth: '92%', padding: 16, backgroundColor: colors.surface, borderTopLeftRadius: 6, borderTopRightRadius: 20, borderBottomLeftRadius: 20, borderBottomRightRadius: 20, gap: 12}, shadow.card]}>
                    {isLive && state.status === 'error' ? (
                      <AppText size={14} color={colors.danger}>
                        AI 응답 실패 — {state.error ?? 'API 서버와 AI 서비스 상태를 확인하세요'}
                      </AppText>
                    ) : t.a ? (
                      <AppText size={15} lh={23}>
                        {t.a}
                      </AppText>
                    ) : (
                      <View style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
                        <ActivityIndicator size="small" color={colors.primary} />
                        <AppText size={14} color={colors.textSub}>
                          답변을 생성하는 중…
                        </AppText>
                      </View>
                    )}
                    {mentioned.map(b => (
                      <View key={b.id} style={{flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, borderRadius: radius.card, backgroundColor: colors.bg}}>
                        <TouchableOpacity
                          onPress={() => navigation.navigate('BuildingDetail', {buildingId: b.id})}
                          accessibilityRole="button"
                          accessibilityLabel={`${b.name} 상세`}
                          style={{flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10}}>
                          <BuildingPhoto url={b.imageUrl} size="thumb" style={{width: 48, height: 48, borderRadius: 12}} />
                          <View style={{flex: 1}}>
                            <AppText weight="extrabold" size={15} numberOfLines={1}>
                              {b.name}
                            </AppText>
                            <AppText size={12} color={colors.textSub}>
                              {b.legacyBuildNum}동 · {b.college ?? '기타'}
                            </AppText>
                          </View>
                        </TouchableOpacity>
                        <PillButton label="길찾기" icon={<RouteIcon size={16} color="#fff" />} onPress={() => route(b)} style={{paddingHorizontal: 14}} />
                      </View>
                    ))}
                  </View>
                </View>
              );
            })}
          </ScrollView>

          <Glass radius={radius.pill} style={{position: 'absolute', left: 16, right: 16, bottom: inputBottom, height: 56, flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 6, gap: 8}}>
            <TextInput
              style={{flex: 1, fontFamily: fonts.medium, fontSize: 16, color: colors.text, height: 56}}
              value={question}
              onChangeText={setQuestion}
              placeholder="질문을 입력하세요"
              placeholderTextColor={colors.textSub}
              onSubmitEditing={() => send(question)}
              returnKeyType="send"
              accessibilityLabel="질문"
            />
            <TouchableOpacity
              onPress={() => send(question)}
              disabled={streaming}
              accessibilityRole="button"
              accessibilityLabel="보내기"
              style={{width: 44, height: 44, borderRadius: radius.pill, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', opacity: streaming ? 0.6 : 1}}>
              {streaming ? <ActivityIndicator color="#fff" size="small" /> : <SendIcon />}
            </TouchableOpacity>
          </Glass>
        </>
      )}
    </KeyboardAvoidingView>
  );
}
