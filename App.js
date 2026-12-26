import React, { useEffect, useRef, useState } from 'react';
import { Platform, StatusBar, StyleSheet, View, Text } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { WebView } from 'react-native-webview';
import GAME_HTML from './game/bundle.generated.js';
const SAVE_KEY='riskoralive:save:v1';
const GAME_SOURCE={html:GAME_HTML,baseUrl:'https://riskoralive.local/'};
function NativeGame(){
 const view=useRef(null),insets=useSafeAreaInsets(),insetsRef=useRef(insets);
 const [failed,setFailed]=useState(false);insetsRef.current=insets;
 function setInsets(){const x=insetsRef.current;const values=JSON.stringify({top:x.top,right:x.right,bottom:x.bottom,left:x.left});view.current?.injectJavaScript('window.riskSetSafeArea?.('+values+');true;')}
 useEffect(setInsets,[insets.top,insets.right,insets.bottom,insets.left]);
 async function hydrate(){try{const raw=await AsyncStorage.getItem(SAVE_KEY);const save=raw?JSON.parse(raw):null;const encoded=JSON.stringify(save).replace(/</g,'\\u003c');setInsets();view.current?.injectJavaScript('window.riskHydrate('+encoded+');true;')}catch{view.current?.injectJavaScript('window.riskHydrate(null);true;')}}
 async function onMessage(event){try{const msg=JSON.parse(event.nativeEvent.data);if(msg.type==='ready')await hydrate();if(msg.type==='save'&&msg.state&&typeof msg.state==='object')await AsyncStorage.setItem(SAVE_KEY,JSON.stringify(msg.state))}catch{}}
 if(failed)return <View style={styles.center}><Text style={styles.error}>Не удалось запустить игровой экран. Перезапустите приложение.</Text></View>;
 return <WebView ref={view} style={styles.web} source={GAME_SOURCE} originWhitelist={['https://riskoralive.local','about:blank']} onShouldStartLoadWithRequest={req=>req.url==='about:blank'||req.url.startsWith('https://riskoralive.local/')} javaScriptEnabled domStorageEnabled allowsInlineMediaPlayback scrollEnabled={false} overScrollMode="never" bounces={false} androidLayerType="hardware" onMessage={onMessage} onLoadEnd={setInsets} onError={()=>setFailed(true)}/>;
}
export default function App(){
 if(Platform.OS==='web')return <View style={styles.root}>{React.createElement('iframe',{title:'Risk or Alive — игровой мир',srcDoc:GAME_HTML,style:{display:'block',width:'100%',height:'100%',border:0,flex:1,background:'#78bac0'},allow:'fullscreen'})}</View>;
 return <SafeAreaProvider><View style={styles.root}><StatusBar hidden/><NativeGame/></View></SafeAreaProvider>;
}
const styles=StyleSheet.create({root:{flex:1,backgroundColor:'#78bac0'},web:{flex:1,backgroundColor:'#78bac0'},center:{flex:1,alignItems:'center',justifyContent:'center',padding:24,backgroundColor:'#183f35'},error:{color:'#fff',textAlign:'center',fontSize:18}});

