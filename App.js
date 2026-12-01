import React, { useEffect, useState } from "react";
import {
  Alert, SafeAreaView, ScrollView, View, Text, TextInput,
  TouchableOpacity, StyleSheet, Platform
} from "react-native";
import * as SQLite from "expo-sqlite";
import * as SecureStore from "expo-secure-store";
import * as FileSystem from "expo-file-system";
import * as Sharing from "expo-sharing";

const dbPromise = SQLite.openDatabaseAsync("sinal_archives.db");
const labels = {
  fr: {
    title:"SINAL ARCHIVES", subtitle:"Gestion locale des archives",
    dashboard:"Tableau de bord", add:"Ajouter un dossier", inventory:"Inventaire",
    classification:"Classement", search:"Recherche", movements:"Entrées / Sorties",
    disposal:"Élimination", reports:"Rapports et sauvegarde",
    reference:"Référence du dossier", service:"Service", year:"Année",
    type:"Type de document", box:"N° de boîte", description:"Description",
    save:"Enregistrer", back:"Retour", dossiers:"Dossiers", find:"Rechercher...",
    edit:"Modifier", delete:"Supprimer", cancel:"Annuler", update:"Mettre à jour",
    noData:"Aucun dossier enregistré.", movementType:"Type de mouvement",
    entry:"Entrée", exit:"Sortie", reason:"Motif / destinataire",
    recordMovement:"Enregistrer le mouvement", retention:"Durée de conservation (années)",
    disposalDate:"Date théorique de fin de conservation", status:"Statut",
    pending:"À vérifier", approved:"Autorisé", destroyed:"Détruit",
    markApproved:"Marquer autorisé", markDestroyed:"Enregistrer destruction",
    warning:"L'application ne donne jamais elle-même l'autorisation de détruire. Vérifiez les textes applicables et obtenez l'autorisation écrite.",
    backup:"Exporter une sauvegarde JSON", logs:"Journal des opérations",
    pin:"Code PIN", unlock:"Déverrouiller", setPin:"Créer un PIN", pinHint:"4 à 8 chiffres",
    wrongPin:"PIN incorrect.", empty:"Veuillez remplir au minimum la référence et le service.",
    confirmDelete:"Supprimer ce dossier ?", movementsTitle:"Mouvements",
    language:"العربية", securityNote:"Données stockées localement sur cet appareil.",
    all:"Tous", dashboardCount:"Total des dossiers", due:"Échéance atteinte",
    noPermission:"Fonction indisponible sur cette plateforme."
  },
  ar: {
    title:"SINAL ARCHIVES", subtitle:"تسيير الأرشيف محلياً",
    dashboard:"لوحة القيادة", add:"إضافة ملف", inventory:"الجرد",
    classification:"التصنيف", search:"البحث", movements:"الدخول والخروج",
    disposal:"الإتلاف", reports:"التقارير والنسخ الاحتياطي",
    reference:"رقم الملف", service:"المصلحة", year:"السنة",
    type:"نوع الوثيقة", box:"رقم الصندوق", description:"الوصف",
    save:"حفظ", back:"رجوع", dossiers:"الملفات", find:"ابحث...",
    edit:"تعديل", delete:"حذف", cancel:"إلغاء", update:"تحديث",
    noData:"لا توجد ملفات مسجلة.", movementType:"نوع الحركة",
    entry:"دخول", exit:"خروج", reason:"السبب / المستلم",
    recordMovement:"تسجيل الحركة", retention:"مدة الحفظ (سنوات)",
    disposalDate:"تاريخ نهاية الحفظ النظري", status:"الحالة",
    pending:"تحتاج إلى التحقق", approved:"مرخص", destroyed:"تم الإتلاف",
    markApproved:"تسجيل الترخيص", markDestroyed:"تسجيل الإتلاف",
    warning:"التطبيق لا يمنح ترخيص الإتلاف تلقائياً. يجب التحقق من القوانين والحصول على ترخيص كتابي.",
    backup:"تصدير نسخة احتياطية JSON", logs:"سجل العمليات",
    pin:"رمز PIN", unlock:"فتح التطبيق", setPin:"إنشاء رمز PIN", pinHint:"من 4 إلى 8 أرقام",
    wrongPin:"رمز PIN غير صحيح.", empty:"أدخل على الأقل رقم الملف والمصلحة.",
    confirmDelete:"هل تريد حذف هذا الملف؟", movementsTitle:"الحركات",
    language:"Français", securityNote:"البيانات محفوظة محلياً على هذا الجهاز.",
    all:"الكل", dashboardCount:"مجموع الملفات", due:"انتهت مدة الحفظ",
    noPermission:"هذه الوظيفة غير متاحة على هذه المنصة."
  }
};

export default function App() {
  const [lang,setLang] = useState("fr");
  const t = labels[lang];
  const [db,setDb] = useState(null);
  const [ready,setReady] = useState(false);
  const [pin,setPin] = useState("");
  const [pinInput,setPinInput] = useState("");
  const [hasPin,setHasPin] = useState(false);
  const [unlocked,setUnlocked] = useState(false);
  const [page,setPage] = useState("dashboard");
  const [items,setItems] = useState([]);
  const [logs,setLogs] = useState([]);
  const [query,setQuery] = useState("");
  const [editing,setEditing] = useState(null);
  const [form,setForm] = useState({reference:"",service:"",year:String(new Date().getFullYear()),type:"",box:"",description:"",retention:"10"});
  const [move,setMove] = useState({dossier_id:"",kind:"Entrée",reason:""});
  const [selected,setSelected] = useState(null);

  const log = async (action, detail) => {
    if (!db) return;
    await db.runAsync("INSERT INTO logs(action,detail,created_at) VALUES(?,?,?)", action, detail, new Date().toISOString());
    loadLogs();
  };
  const loadItems = async () => {
    if (!db) return;
    setItems(await db.getAllAsync("SELECT * FROM dossiers ORDER BY id DESC"));
  };
  const loadLogs = async () => {
    if (!db) return;
    setLogs(await db.getAllAsync("SELECT * FROM logs ORDER BY id DESC LIMIT 100"));
  };

  useEffect(() => {
    (async()=>{
      try {
        const database = await dbPromise;
        await database.execAsync(`
          PRAGMA journal_mode = WAL;
          CREATE TABLE IF NOT EXISTS dossiers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            reference TEXT NOT NULL, service TEXT NOT NULL, year TEXT,
            type TEXT, box TEXT, description TEXT, retention INTEGER DEFAULT 10,
            disposal_status TEXT DEFAULT 'pending', created_at TEXT
          );
          CREATE TABLE IF NOT EXISTS movements (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            dossier_id INTEGER, kind TEXT, reason TEXT, created_at TEXT
          );
          CREATE TABLE IF NOT EXISTS logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            action TEXT, detail TEXT, created_at TEXT
          );
        `);
        setDb(database);
        const storedPin = await SecureStore.getItemAsync("sinal_pin");
        setHasPin(!!storedPin);
        setReady(true);
        setTimeout(()=>{},0);
      } catch(e) {
        Alert.alert("Database", String(e));
      }
    })();
  }, []);

  useEffect(()=>{ if(db){loadItems();loadLogs();} },[db]);

  const savePin = async () => {
    if (!/^\d{4,8}$/.test(pinInput)) return Alert.alert(t.pin,t.pinHint);
    await SecureStore.setItemAsync("sinal_pin",pinInput);
    setHasPin(true); setUnlocked(true); setPinInput("");
  };
  const unlock = async () => {
    const stored = await SecureStore.getItemAsync("sinal_pin");
    if(pinInput===stored){setUnlocked(true);setPinInput("");}
    else Alert.alert(t.pin,t.wrongPin);
  };
  const resetForm = () => {
    setForm({reference:"",service:"",year:String(new Date().getFullYear()),type:"",box:"",description:"",retention:"10"});
    setEditing(null);
  };
  const saveDossier = async () => {
    if(!form.reference.trim() || !form.service.trim()) return Alert.alert(t.title,t.empty);
    const values=[form.reference.trim(),form.service.trim(),form.year,form.type,form.box,form.description,Number(form.retention)||10];
    if(editing){
      await db.runAsync(`UPDATE dossiers SET reference=?,service=?,year=?,type=?,box=?,description=?,retention=? WHERE id=?`,...values,editing.id);
      await log("UPDATE",form.reference);
    } else {
      await db.runAsync(`INSERT INTO dossiers(reference,service,year,type,box,description,retention,created_at) VALUES(?,?,?,?,?,?,?,?)`,...values,new Date().toISOString());
      await log("CREATE",form.reference);
    }
    resetForm(); await loadItems(); setPage("inventory");
  };
  const editItem = item => {
    setEditing(item);
    setForm({reference:item.reference,service:item.service,year:item.year||"",type:item.type||"",box:item.box||"",description:item.description||"",retention:String(item.retention||10)});
    setPage("add");
  };
  const deleteItem = item => Alert.alert(t.delete,t.confirmDelete,[
    {text:t.cancel,style:"cancel"},
    {text:t.delete,style:"destructive",onPress:async()=>{
      await db.runAsync("DELETE FROM dossiers WHERE id=?",item.id);
      await log("DELETE",item.reference); await loadItems();
    }}
  ]);
  const saveMovement = async () => {
    if(!move.dossier_id) return Alert.alert(t.movements,t.empty);
    await db.runAsync("INSERT INTO movements(dossier_id,kind,reason,created_at) VALUES(?,?,?,?)",Number(move.dossier_id),move.kind,move.reason,new Date().toISOString());
    await log("MOVEMENT",`${move.kind}: ${move.reason}`);
    setMove({dossier_id:"",kind:"Entrée",reason:""});
    Alert.alert(t.movements,t.save);
  };
  const updateDisposal = async (item,status) => {
    await db.runAsync("UPDATE dossiers SET disposal_status=? WHERE id=?",status,item.id);
    await log("DISPOSAL_STATUS",`${item.reference}: ${status}`);
    await loadItems();
  };
  const exportBackup = async () => {
    try {
      const backup = {
        app:"SINAL ARCHIVES", version:1, exported_at:new Date().toISOString(),
        dossiers:await db.getAllAsync("SELECT * FROM dossiers"),
        movements:await db.getAllAsync("SELECT * FROM movements"),
        logs:await db.getAllAsync("SELECT * FROM logs")
      };
      const path=FileSystem.documentDirectory+"sinal_archives_backup.json";
      await FileSystem.writeAsStringAsync(path,JSON.stringify(backup,null,2));
      if(await Sharing.isAvailableAsync()) await Sharing.shareAsync(path);
      else Alert.alert(t.backup,path);
    } catch(e){Alert.alert(t.backup,String(e));}
  };

  const field=(key,label,keyboardType="default")=>(
    <TextInput key={key} style={styles.input} placeholder={label}
      keyboardType={keyboardType} value={form[key]}
      onChangeText={v=>setForm({...form,[key]:v})}/>
  );
  const button=(label,onPress,secondary=false)=>(
    <TouchableOpacity onPress={onPress} style={[styles.button,secondary&&styles.secondary]}>
      <Text style={[styles.buttonText,secondary&&styles.secondaryText]}>{label}</Text>
    </TouchableOpacity>
  );
  const titleFor = p => ({
    dashboard:t.dashboard,add:t.add,inventory:t.inventory,classification:t.classification,
    search:t.search,movements:t.movements,disposal:t.disposal,reports:t.reports
  }[p]||t.title);

  if(!ready) return <SafeAreaView style={styles.center}><Text>Loading SINAL ARCHIVES...</Text></SafeAreaView>;
  if(!unlocked) return (
    <SafeAreaView style={styles.center}>
      <Text style={styles.logo}>{t.title}</Text>
      <Text style={styles.heading}>{hasPin?t.unlock:t.setPin}</Text>
      <TextInput style={styles.input} placeholder={t.pinHint} keyboardType="number-pad" secureTextEntry value={pinInput} onChangeText={setPinInput}/>
      {button(hasPin?t.unlock:t.setPin,hasPin?unlock:savePin)}
      <Text style={styles.muted}>{t.securityNote}</Text>
    </SafeAreaView>
  );

  const visibleItems = items.filter(x => `${x.reference} ${x.service} ${x.year} ${x.type} ${x.box} ${x.description}`.toLowerCase().includes(query.toLowerCase()));
  const dueItems = items.filter(x => x.year && Number(x.year)+Number(x.retention||10) <= new Date().getFullYear());

  return (
    <SafeAreaView style={styles.app}>
      <View style={styles.top}>
        <View><Text style={styles.logo}>{t.title}</Text><Text style={styles.topSub}>{t.subtitle}</Text></View>
        <TouchableOpacity onPress={()=>setLang(lang==="fr"?"ar":"fr")} style={styles.lang}><Text>{t.language}</Text></TouchableOpacity>
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.heading}>{titleFor(page)}</Text>
        {page==="dashboard" && <>
          <View style={styles.metric}><Text style={styles.metricNum}>{items.length}</Text><Text style={styles.metricLabel}>{t.dashboardCount}</Text></View>
          <View style={styles.metric}><Text style={styles.metricNum}>{dueItems.length}</Text><Text style={styles.metricLabel}>{t.due}</Text></View>
          {["add","inventory","classification","search","movements","disposal","reports"].map(p=>button(titleFor(p),()=>{setPage(p);setQuery("");}))}
        </>}
        {page==="add" && <>
          {field("reference",t.reference)}{field("service",t.service)}{field("year",t.year,"numeric")}
          {field("type",t.type)}{field("box",t.box)}{field("description",t.description)}
          {field("retention",t.retention,"numeric")}
          {button(editing?t.update:t.save,saveDossier)}
          {button(t.cancel,()=>{resetForm();setPage("dashboard");},true)}
        </>}
        {(page==="inventory"||page==="search"||page==="classification") && <>
          <TextInput style={styles.input} placeholder={t.find} value={query} onChangeText={setQuery}/>
          {visibleItems.length===0?<Text style={styles.muted}>{t.noData}</Text>:visibleItems.map(item=>(
            <View style={styles.item} key={item.id}>
              <Text style={styles.itemTitle}>{item.reference} · {item.service}</Text>
              <Text style={styles.muted}>{item.year} · {item.type} · {item.box}</Text>
              <Text>{item.description}</Text>
              <View style={styles.row}>{button(t.edit,()=>editItem(item),true)}{button(t.delete,()=>deleteItem(item),true)}</View>
            </View>
          ))}
        </>}
        {page==="movements" && <>
          <Text style={styles.muted}>{t.dossiers}: {items.length}</Text>
          <TextInput style={styles.input} placeholder="ID dossier" keyboardType="numeric" value={move.dossier_id} onChangeText={v=>setMove({...move,dossier_id:v})}/>
          <View style={styles.row}>{button(t.entry,()=>setMove({...move,kind:"Entrée"}),move.kind!=="Entrée")}{button(t.exit,()=>setMove({...move,kind:"Sortie"}),move.kind!=="Sortie")}</View>
          <TextInput style={styles.input} placeholder={t.reason} value={move.reason} onChangeText={v=>setMove({...move,reason:v})}/>
          {button(t.recordMovement,saveMovement)}
          <Text style={styles.muted}>{t.movementsTitle} (ID du dossier à saisir)</Text>
          {logs.filter(x=>x.action==="MOVEMENT").map(x=><Text style={styles.log} key={x.id}>{x.created_at} — {x.detail}</Text>)}
        </>}
        {page==="disposal" && <>
          <Text style={styles.warning}>{t.warning}</Text>
          {items.map(item=><View style={styles.item} key={item.id}>
            <Text style={styles.itemTitle}>{item.reference} · {item.year}</Text>
            <Text>{t.status}: {item.disposal_status}</Text>
            {button(t.markApproved,()=>updateDisposal(item,"approved"),true)}
            {button(t.markDestroyed,()=>updateDisposal(item,"destroyed"),true)}
          </View>)}
        </>}
        {page==="reports" && <>
          <View style={styles.metric}><Text style={styles.metricNum}>{items.length}</Text><Text>{t.dashboardCount}</Text></View>
          {button(t.backup,exportBackup)}
          <Text style={styles.itemTitle}>{t.logs}</Text>
          {logs.map(x=><Text style={styles.log} key={x.id}>{x.created_at} · {x.action} · {x.detail}</Text>)}
        </>}
        {page!=="dashboard" && button(t.back,()=>setPage("dashboard"),true)}
      </ScrollView>
      <Text style={styles.footer}>SINAL ARCHIVES · Offline local database</Text>
    </SafeAreaView>
  );
}

const styles=StyleSheet.create({
  app:{flex:1,backgroundColor:"#F2F5F9"},
  center:{flex:1,justifyContent:"center",padding:24,backgroundColor:"#F2F5F9"},
  top:{backgroundColor:"#123B5D",padding:18,paddingTop:28,flexDirection:"row",justifyContent:"space-between",alignItems:"center"},
  logo:{fontSize:21,fontWeight:"bold",color:"#fff"},
  topSub:{color:"#D8E6F1",marginTop:4},
  lang:{backgroundColor:"#fff",padding:10,borderRadius:8},
  body:{padding:16,paddingBottom:32},
  heading:{fontSize:22,fontWeight:"bold",color:"#123B5D",marginBottom:16,textAlign:"center"},
  metric:{backgroundColor:"#fff",padding:18,borderRadius:12,marginBottom:12,alignItems:"center"},
  metricNum:{fontSize:30,fontWeight:"bold",color:"#123B5D"},
  metricLabel:{color:"#526779"},
  button:{backgroundColor:"#123B5D",padding:14,borderRadius:10,marginVertical:5,alignItems:"center"},
  buttonText:{color:"#fff",fontWeight:"bold"},
  secondary:{backgroundColor:"#E2EAF1",flex:1},
  secondaryText:{color:"#123B5D"},
  input:{backgroundColor:"#fff",borderWidth:1,borderColor:"#D5DEE8",padding:13,borderRadius:9,marginBottom:10,fontSize:15},
  item:{backgroundColor:"#fff",padding:14,borderRadius:10,marginBottom:10},
  itemTitle:{fontWeight:"bold",color:"#123B5D",fontSize:16,marginBottom:5},
  muted:{color:"#647789",marginVertical:5},
  row:{flexDirection:"row",gap:8,alignItems:"center"},
  warning:{backgroundColor:"#FFF1D6",color:"#76510A",padding:12,borderRadius:9,marginBottom:12},
  log:{fontSize:12,color:"#425466",paddingVertical:5,borderBottomWidth:1,borderBottomColor:"#E3E9EF"},
  footer:{textAlign:"center",padding:8,color:"#718096",fontSize:11}
});
