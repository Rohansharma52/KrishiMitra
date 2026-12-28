/**
 * What the on-device model can recognise, and what to tell the farmer about it.
 * Every text is [English, Hindi]. Other languages go through the usual translation.
 * No pesticide is named here: the photo alone is never enough to choose one.
 */
export type Pair = readonly [en: string, hi: string];

export interface LeafProblem {
  crop: Crop;
  name: Pair;
  cause: "fungus" | "bacteria" | "virus" | "mite" | "water_mould";
  severity: "low" | "medium" | "high";
  summary: Pair;
  /** The one check in the field that best separates this from its look-alikes. */
  check: Pair;
  /** What to do now that is particular to this problem. */
  first: Pair;
  alike: readonly string[];
}
export type Crop = "apple" | "grape" | "maize" | "pepper" | "potato" | "tomato";

export const LEAF_CROPS: Record<Crop, Pair> = {
  apple: ["Apple", "सेब"], grape: ["Grape", "अंगूर"], maize: ["Maize", "मक्का"],
  pepper: ["Capsicum and chilli", "शिमला मिर्च और मिर्च"], potato: ["Potato", "आलू"], tomato: ["Tomato", "टमाटर"],
};

const prune: Pair = ["Cut out the affected leaves and twigs on a dry day and burn or bury them away from the orchard.", "सूखे दिन रोगी पत्ते और टहनियां काटें और बाग से दूर जला दें या गाड़ दें।"];
const pick: Pair = ["Pick off the affected leaves on a dry day and bury them away from the field. Do not leave them between the rows.", "सूखे दिन रोगी पत्ते तोड़कर खेत से दूर गाड़ दें। उन्हें क्यारियों में न छोड़ें।"];
const pull: Pair = ["Pull out badly affected plants, put them in a bag and bury them. They cannot be cured.", "ज्यादा रोगी पौधे उखाड़कर थैली में भरें और गाड़ दें। वे ठीक नहीं हो सकते।"];
const watch: Pair = ["Check whether new leaves above the ear are getting spots. Old lower leaves matter less for the grain.", "देखें कि भुट्टे के ऊपर के नए पत्तों पर धब्बे आ रहे हैं या नहीं। नीचे के पुराने पत्तों से दाने पर कम असर पड़ता है।"];

export const LEAF_PROBLEMS: Record<string, LeafProblem> = {
  apple_scab: { crop: "apple", name: ["Apple scab", "सेब की पपड़ी (स्कैब)"], cause: "fungus", severity: "medium", first: prune, alike: ["apple_black_rot", "apple_rust"],
    summary: ["A fungus that grows in cool, wet spring weather. It marks the leaves first and then the fruit.", "यह फफूंद ठंडे और गीले वसंत में बढ़ती है। पहले पत्तों पर, फिर फल पर निशान बनते हैं।"],
    check: ["Dull olive-green or brown patches that feel velvety, often with blurred edges.", "जैतूनी हरे या भूरे मखमली धब्बे, जिनके किनारे अक्सर धुंधले होते हैं।"] },
  apple_black_rot: { crop: "apple", name: ["Black rot of apple", "सेब का काला सड़न"], cause: "fungus", severity: "medium", first: prune, alike: ["apple_scab", "apple_rust"],
    summary: ["A fungus that lives in dead wood and old fruit, and spots the leaves in warm, wet weather.", "यह फफूंद सूखी लकड़ी और पुराने फलों में रहती है और गर्म, गीले मौसम में पत्तों पर धब्बे बनाती है।"],
    check: ["Round spots with a purple edge and a tan centre, like a frog's eye. Look for dead bark or dried fruit nearby.", "बैंगनी किनारे और हल्के भूरे बीच वाले गोल धब्बे, मेंढक की आंख जैसे। पास में सूखी छाल या सूखे फल भी देखें।"] },
  apple_rust: { crop: "apple", name: ["Apple rust", "सेब का रतुआ"], cause: "fungus", severity: "medium", first: prune, alike: ["apple_scab", "apple_black_rot"],
    summary: ["A fungus that needs juniper or cedar trees nearby to complete its life.", "इस फफूंद को अपना जीवन पूरा करने के लिए पास में जूनिपर या देवदार जैसे पेड़ चाहिए।"],
    check: ["Bright yellow-orange spots on top of the leaf, with small tubes or bumps under them.", "पत्ते के ऊपर चमकीले पीले-नारंगी धब्बे और उनके नीचे छोटे उभार या नलियां।"] },
  grape_black_rot: { crop: "grape", name: ["Black rot of grape", "अंगूर का काला सड़न"], cause: "fungus", severity: "high", first: prune, alike: ["grape_leaf_blight", "grape_esca"],
    summary: ["A fungus that spreads in warm, wet weather and can shrivel whole bunches.", "यह फफूंद गर्म और गीले मौसम में फैलती है और पूरे गुच्छे सुखा सकती है।"],
    check: ["Small brown round spots with a dark edge and tiny black dots inside. Berries turn into hard black raisins.", "गहरे किनारे वाले छोटे भूरे गोल धब्बे, जिनके अंदर बारीक काले दाने हों। दाने सूखकर कड़े काले हो जाते हैं।"] },
  grape_esca: { crop: "grape", name: ["Esca (black measles) of grape", "अंगूर का एस्का रोग"], cause: "fungus", severity: "high", alike: ["grape_black_rot", "grape_leaf_blight"],
    first: ["Mark the vine now. In the dry season cut back to clean wood, and paint large cuts.", "बेल पर अभी निशान लगा दें। सूखे मौसम में साफ लकड़ी तक काटें और बड़े कटे हिस्से पर लेप लगाएं।"],
    summary: ["Fungi inside the trunk block the vine's water. Spraying the leaves does not reach them.", "तने के अंदर की फफूंद बेल का पानी रोक देती है। पत्तों पर छिड़काव वहां तक नहीं पहुंचता।"],
    check: ["Yellow or red stripes between green veins. The wood inside a cut trunk shows dark spots.", "हरी नसों के बीच पीली या लाल धारियां। तना काटने पर लकड़ी के अंदर गहरे धब्बे दिखते हैं।"] },
  grape_leaf_blight: { crop: "grape", name: ["Leaf blight of grape", "अंगूर का पत्ती झुलसा"], cause: "fungus", severity: "medium", first: prune, alike: ["grape_black_rot", "grape_esca"],
    summary: ["A fungus that dries the leaves late in the season and weakens next year's crop.", "यह फफूंद मौसम के अंत में पत्ते सुखाती है और अगले साल की फसल कमजोर करती है।"],
    check: ["Large, uneven dark brown patches that join together. No tiny black dots inside them.", "बड़े, टेढ़े-मेढ़े गहरे भूरे धब्बे जो आपस में मिल जाते हैं। अंदर बारीक काले दाने नहीं होते।"] },
  maize_gray_leaf_spot: { crop: "maize", name: ["Grey leaf spot of maize", "मक्का का धूसर पत्ती धब्बा"], cause: "fungus", severity: "medium", first: watch, alike: ["maize_leaf_blight", "maize_rust"],
    summary: ["A fungus that lives on old maize stalks and spreads in warm, humid weather.", "यह फफूंद मक्का के पुराने डंठलों पर रहती है और गर्म, नम मौसम में फैलती है।"],
    check: ["Narrow grey-brown boxes with straight sides, held between the veins.", "नसों के बीच सीधे किनारे वाले पतले, धूसर-भूरे आयताकार धब्बे।"] },
  maize_rust: { crop: "maize", name: ["Common rust of maize", "मक्का का रतुआ"], cause: "fungus", severity: "low", first: watch, alike: ["maize_gray_leaf_spot", "maize_leaf_blight"],
    summary: ["A fungus carried by the wind. Light attacks rarely cut the harvest much.", "यह फफूंद हवा से फैलती है। हल्के प्रकोप से उपज पर आमतौर पर कम असर पड़ता है।"],
    check: ["Rub the leaf with a finger. Rust leaves reddish-brown powder on the skin.", "पत्ते को उंगली से रगड़ें। रतुआ हो तो लाल-भूरा चूर्ण उंगली पर लगता है।"] },
  maize_leaf_blight: { crop: "maize", name: ["Northern leaf blight of maize", "मक्का का उत्तरी पत्ती झुलसा"], cause: "fungus", severity: "high", first: watch, alike: ["maize_gray_leaf_spot", "maize_rust"],
    summary: ["A fungus that spreads in cool, wet weather. It costs most when it comes before the silk.", "यह फफूंद ठंडे और गीले मौसम में फैलती है। भुट्टे के बाल आने से पहले लगे तो ज्यादा नुकसान होता है।"],
    check: ["Long grey-green or tan patches shaped like a cigar, often as long as a finger or more.", "सिगार के आकार के लंबे धूसर-हरे या भूरे धब्बे, अक्सर उंगली जितने या उससे लंबे।"] },
  pepper_bacterial_spot: { crop: "pepper", name: ["Bacterial spot of pepper", "मिर्च का जीवाणु धब्बा"], cause: "bacteria", severity: "high", first: pick, alike: ["fungal_spot", "water_stress"],
    summary: ["Bacteria spread by rain splash, seed and wet hands. A medicine for fungus does not cure it.", "यह जीवाणु बारिश के छींटों, बीज और गीले हाथों से फैलता है। फफूंद की दवा से यह ठीक नहीं होता।"],
    check: ["Small dark spots that look wet at first, then dry and tear. Affected leaves turn yellow and drop.", "छोटे गहरे धब्बे जो पहले गीले लगते हैं, फिर सूखकर फटते हैं। रोगी पत्ते पीले होकर गिरते हैं।"] },
  potato_early_blight: { crop: "potato", name: ["Early blight of potato", "आलू का अगेती झुलसा"], cause: "fungus", severity: "medium", first: pick, alike: ["potato_late_blight", "nutrient"],
    summary: ["A fungus that attacks older leaves first, mostly on hungry or ageing plants.", "यह फफूंद पहले पुराने पत्तों पर लगती है, खासकर कमजोर या उम्रदार पौधों पर।"],
    check: ["Dry brown spots with rings inside, like a target. They start on the lowest leaves.", "सूखे भूरे धब्बे जिनके अंदर निशाने जैसे छल्ले हों। ये सबसे नीचे के पत्तों से शुरू होते हैं।"] },
  potato_late_blight: { crop: "potato", name: ["Late blight of potato", "आलू का पछेती झुलसा"], cause: "water_mould", severity: "high", alike: ["potato_early_blight", "water_stress"],
    first: ["Act today. Call your Krishi Vigyan Kendra, because in cool, wet weather this can take the whole field in days.", "आज ही कदम उठाएं। कृषि विज्ञान केंद्र को फोन करें, क्योंकि ठंडे, गीले मौसम में यह कुछ ही दिनों में पूरा खेत बिगाड़ सकता है।"],
    summary: ["The most dangerous potato disease. It spreads very fast in cool, wet or foggy weather.", "आलू का सबसे खतरनाक रोग। ठंडे, गीले या कोहरे वाले मौसम में बहुत तेजी से फैलता है।"],
    check: ["Dark, wet-looking patches from the leaf edge. In the early morning look for white mould underneath.", "पत्ते के किनारे से गहरे, गीले से धब्बे। सुबह-सुबह पत्ते के नीचे सफेद फफूंद देखें।"] },
  tomato_bacterial_spot: { crop: "tomato", name: ["Bacterial spot of tomato", "टमाटर का जीवाणु धब्बा"], cause: "bacteria", severity: "high", first: pick, alike: ["tomato_septoria", "tomato_target_spot"],
    summary: ["Bacteria spread by rain splash, seed and wet hands. A medicine for fungus does not cure it.", "यह जीवाणु बारिश के छींटों, बीज और गीले हाथों से फैलता है। फफूंद की दवा से यह ठीक नहीं होता।"],
    check: ["Many tiny dark spots, greasy or wet-looking, without rings. Green fruit gets small rough scabs.", "बहुत सारे छोटे गहरे धब्बे, चिकने या गीले से, बिना छल्लों के। हरे फल पर छोटी खुरदरी पपड़ी बनती है।"] },
  tomato_early_blight: { crop: "tomato", name: ["Early blight of tomato", "टमाटर का अगेती झुलसा"], cause: "fungus", severity: "medium", first: pick, alike: ["tomato_target_spot", "tomato_septoria", "tomato_late_blight"],
    summary: ["A fungus that climbs from the oldest leaves upwards in warm, wet weather.", "यह फफूंद गर्म और गीले मौसम में सबसे पुराने पत्तों से ऊपर की ओर बढ़ती है।"],
    check: ["Brown spots with clear rings, like a target, and yellow around them. Lowest leaves first.", "निशाने जैसे साफ छल्लों वाले भूरे धब्बे, जिनके आसपास पीलापन हो। पहले सबसे नीचे के पत्तों पर।"] },
  tomato_late_blight: { crop: "tomato", name: ["Late blight of tomato", "टमाटर का पछेती झुलसा"], cause: "water_mould", severity: "high", alike: ["tomato_early_blight", "water_stress"],
    first: ["Act today. Call your Krishi Vigyan Kendra, because in cool, wet weather this can take the whole field in days.", "आज ही कदम उठाएं। कृषि विज्ञान केंद्र को फोन करें, क्योंकि ठंडे, गीले मौसम में यह कुछ ही दिनों में पूरा खेत बिगाड़ सकता है।"],
    summary: ["Spreads very fast in cool, wet weather, and moves between potato and tomato fields.", "ठंडे, गीले मौसम में बहुत तेजी से फैलता है और आलू व टमाटर के खेतों के बीच जाता है।"],
    check: ["Large, dark, wet-looking patches without rings. In the early morning look for white mould underneath.", "बड़े, गहरे, गीले से धब्बे, बिना छल्लों के। सुबह-सुबह पत्ते के नीचे सफेद फफूंद देखें।"] },
  tomato_leaf_mold: { crop: "tomato", name: ["Leaf mould of tomato", "टमाटर की पत्ती फफूंद"], cause: "fungus", severity: "medium", alike: ["tomato_early_blight", "nutrient"],
    first: ["Let air in: open the sides of the polyhouse, and remove the lowest leaves on a dry day.", "हवा आने दें: पॉलीहाउस के किनारे खोलें और सूखे दिन सबसे नीचे के पत्ते हटा दें।"],
    summary: ["A fungus of still, humid air, mostly in polyhouses and very dense crops.", "यह फफूंद रुकी हुई नम हवा में होती है, ज्यादातर पॉलीहाउस और बहुत घनी फसल में।"],
    check: ["Pale yellow patches on top, with olive or brown velvet mould exactly below them.", "ऊपर हल्के पीले धब्बे और ठीक उनके नीचे जैतूनी या भूरी मखमली फफूंद।"] },
  tomato_septoria: { crop: "tomato", name: ["Septoria leaf spot of tomato", "टमाटर का सेप्टोरिया पत्ती धब्बा"], cause: "fungus", severity: "medium", first: pick, alike: ["tomato_bacterial_spot", "tomato_early_blight"],
    summary: ["A fungus that strips the lower leaves in long wet spells. It does not attack the fruit.", "यह फफूंद लंबे गीले मौसम में नीचे के पत्ते गिरा देती है। फल पर नहीं लगती।"],
    check: ["Many small round spots with a grey centre and dark edge. Tiny black dots inside each one.", "बहुत सारे छोटे गोल धब्बे, बीच में धूसर और किनारे पर गहरे। हर एक के अंदर बारीक काले दाने।"] },
  tomato_spider_mites: { crop: "tomato", name: ["Spider mites on tomato", "टमाटर पर लाल मकड़ी"], cause: "mite", severity: "medium", alike: ["nutrient", "water_stress"],
    first: ["Wash the underside of the leaves with a strong spray of plain water in the morning, for three or four days.", "तीन-चार दिन सुबह पत्तों के नीचे सादे पानी की तेज फुहार मारें।"],
    summary: ["Tiny mites, smaller than a pinhead, that suck the leaf in hot, dry weather. This is not a disease.", "सुई की नोक से भी छोटी मकड़ी जो गर्म और सूखे मौसम में पत्ते का रस चूसती है। यह रोग नहीं है।"],
    check: ["Fine pale dots all over and thin webs below. Tap the leaf over white paper and watch for moving specks.", "पूरे पत्ते पर बारीक फीके बिंदु और नीचे पतले जाले। पत्ते को सफेद कागज पर झाड़ें और चलते हुए कण देखें।"] },
  tomato_target_spot: { crop: "tomato", name: ["Target spot of tomato", "टमाटर का टारगेट धब्बा"], cause: "fungus", severity: "medium", first: pick, alike: ["tomato_early_blight", "tomato_bacterial_spot"],
    summary: ["A fungus of warm, humid weather that spots both leaves and fruit.", "गर्म और नम मौसम की फफूंद, जो पत्तों और फलों दोनों पर धब्बे बनाती है।"],
    check: ["Small brown spots with a light centre and faint rings, spread over the whole plant and not only the lowest leaves.", "हल्के बीच और फीके छल्लों वाले छोटे भूरे धब्बे, जो केवल नीचे नहीं, पूरे पौधे पर फैले हों।"] },
  tomato_yellow_curl: { crop: "tomato", name: ["Yellow leaf curl virus of tomato", "टमाटर का पीला पत्ती मरोड़ विषाणु"], cause: "virus", severity: "high", first: pull, alike: ["tomato_mosaic", "nutrient"],
    summary: ["A virus carried by whitefly. No medicine cures it, so stopping the whitefly protects the healthy plants.", "यह विषाणु सफेद मक्खी से फैलता है। इसकी कोई दवा नहीं है, इसलिए सफेद मक्खी रोकने से ही स्वस्थ पौधे बचते हैं।"],
    check: ["New leaves are small, yellow at the edge and cupped upwards. Shake the plant and look for tiny white flies.", "नए पत्ते छोटे, किनारे से पीले और ऊपर की ओर मुड़े हुए। पौधा हिलाएं और छोटी सफेद मक्खियां देखें।"] },
  tomato_mosaic: { crop: "tomato", name: ["Mosaic virus of tomato", "टमाटर का मोज़ेक विषाणु"], cause: "virus", severity: "high", first: pull, alike: ["tomato_yellow_curl", "nutrient"],
    summary: ["A virus spread by hands, tools and tobacco. No medicine cures it.", "यह विषाणु हाथों, औजारों और तंबाकू से फैलता है। इसकी कोई दवा नहीं है।"],
    check: ["Light and dark green patches like a map, and narrow or twisted leaves.", "नक्शे जैसे हल्के और गहरे हरे चकत्ते, और पतले या मुड़े हुए पत्ते।"] },
};

/** Common causes that the model was not trained on but that look similar. */
export const OTHER_CAUSES: Record<string, { name: Pair; check: Pair }> = {
  nutrient: { name: ["Lack of a nutrient", "पोषक तत्व की कमी"], check: ["Many plants show the same even yellowing, without separate spots. A soil test confirms it.", "कई पौधों पर एक जैसा पीलापन, अलग-अलग धब्बे नहीं। मिट्टी जांच से पक्का होता है।"] },
  water_stress: { name: ["Sun, wind or water damage", "धूप, हवा या पानी से नुकसान"], check: ["Dry edges on the side facing the sun or wind, and no new spots after a week.", "धूप या हवा की तरफ के किनारे सूखे हों और एक हफ्ते बाद नए धब्बे न आएं।"] },
  fungal_spot: { name: ["A fungal leaf spot", "फफूंद का पत्ती धब्बा"], check: ["Round spots with a grey or tan centre and a dark edge, that do not look wet.", "धूसर या हल्के भूरे बीच और गहरे किनारे वाले गोल धब्बे, जो गीले नहीं लगते।"] },
};

export const CAUSE_STEPS: Record<LeafProblem["cause"], Pair[]> = {
  fungus: [["Water the soil, not the leaves, and water in the morning so the plant dries by evening.", "पानी मिट्टी में दें, पत्तों पर नहीं। सुबह दें ताकि शाम तक पौधा सूख जाए।"], ["If it keeps spreading, show a leaf at the Krishi Vigyan Kendra and ask which registered fungicide suits it.", "फैलता रहे तो कृषि विज्ञान केंद्र में पत्ता दिखाएं और पूछें कि कौन सी पंजीकृत फफूंदनाशी ठीक रहेगी।"]],
  water_mould: [["Stop overhead watering and do not walk through the crop while it is wet.", "ऊपर से पानी देना बंद करें और गीली फसल में न चलें।"], ["Ask today which registered medicine to use. Ordinary fungicides may not work on this one.", "आज ही पूछें कि कौन सी पंजीकृत दवा डालनी है। साधारण फफूंदनाशी इस पर असर न करे, ऐसा हो सकता है।"]],
  bacteria: [["Do not work in the crop while it is wet, and wash hands and tools between rows.", "गीली फसल में काम न करें और कतारों के बीच हाथ और औजार धोएं।"], ["Do not buy a fungicide on your own. Have the leaf checked first, because bacteria need a different treatment.", "अपने आप फफूंदनाशी न खरीदें। पहले पत्ते की जांच कराएं, क्योंकि जीवाणु का उपचार अलग होता है।"]],
  virus: [["Wash hands and tools with soap after touching a sick plant, and do not smoke in the field.", "रोगी पौधा छूने के बाद हाथ और औजार साबुन से धोएं और खेत में बीड़ी-सिगरेट न पिएं।"], ["Do not spend money on a medicine for the virus. Put up yellow sticky traps to see if insects are carrying it.", "विषाणु की दवा पर पैसा खर्च न करें। पीले चिपचिपे ट्रैप लगाकर देखें कि कीट इसे फैला रहे हैं या नहीं।"]],
  mite: [["Keep the plants well watered. Dry, dusty plants suffer most.", "पौधों को ठीक से पानी दें। सूखे और धूल भरे पौधों पर असर ज्यादा होता है।"], ["Avoid spraying ordinary insecticide. It kills the insects that eat mites and can make this worse.", "साधारण कीटनाशक न छिड़कें। वह मकड़ी खाने वाले मित्र कीट मारता है और समस्या बढ़ सकती है।"]],
};
export const CAUSE_PREVENTION: Record<LeafProblem["cause"], Pair[]> = {
  fungus: [["Clear old leaves and stalks after harvest, and grow a different crop family next.", "कटाई के बाद पुराने पत्ते और डंठल हटाएं और अगली बार दूसरे परिवार की फसल लगाएं।"], ["Choose a resistant variety and leave enough space for air between plants.", "रोग रोधी किस्म चुनें और पौधों के बीच हवा के लिए पर्याप्त जगह रखें।"]],
  water_mould: [["Plant certified seed and destroy leftover tubers and plants from the last crop.", "प्रमाणित बीज लगाएं और पिछली फसल के बचे कंद और पौधे नष्ट करें।"], ["Follow blight warnings from your Krishi Vigyan Kendra in cool, foggy weeks.", "ठंडे और कोहरे वाले हफ्तों में कृषि विज्ञान केंद्र की झुलसा चेतावनी पर ध्यान दें।"]],
  bacteria: [["Use certified, disease-free seed or seedlings.", "प्रमाणित और रोग मुक्त बीज या पौध लगाएं।"], ["Do not grow tomato, chilli or brinjal in the same field for two years.", "दो साल तक उसी खेत में टमाटर, मिर्च या बैंगन न लगाएं।"]],
  virus: [["Raise seedlings under insect net and choose a virus-resistant variety.", "पौध कीट-जाली के नीचे तैयार करें और विषाणु रोधी किस्म चुनें।"], ["Remove weeds around the field, because the virus and the insects live on them.", "खेत के आसपास के खरपतवार हटाएं, क्योंकि विषाणु और कीट उन पर रहते हैं।"]],
  mite: [["Check under the leaves every week in hot, dry weather.", "गर्म और सूखे मौसम में हर हफ्ते पत्तों के नीचे देखें।"], ["Keep field roads damp and weeds low, because dust and weeds help mites.", "खेत के रास्ते नम रखें और खरपतवार कम रखें, क्योंकि धूल और खरपतवार से मकड़ी बढ़ती है।"]],
};
export const HEALTHY: { summary: Pair; steps: Pair[] } = {
  summary: ["No sign of the diseases this check knows.", "यह जांच जिन रोगों को पहचानती है, उनमें से किसी का निशान नहीं मिला।"],
  steps: [["No medicine is needed. Look at the underside of a few leaves once a week.", "किसी दवा की जरूरत नहीं है। हफ्ते में एक बार कुछ पत्तों के नीचे देख लें।"], ["If the plant looks weak although the leaf is clean, check the roots, water and soil.", "पत्ता साफ हो फिर भी पौधा कमजोर लगे, तो जड़, पानी और मिट्टी देखें।"]],
};
