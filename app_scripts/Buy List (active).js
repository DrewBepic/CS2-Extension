function buylist() {
  let url = "https://csfloat.com/api/v1/me/trades?state=pending,queued&limit=5000&role=seller"
  const scriptProperties = PropertiesService.getScriptProperties();
  const apiKey = scriptProperties.getProperty("CSFLOAT_API_KEY");

  var options = {
    method: "get",
    headers: {
      "User-Agent": "Mozilla/5.0",
      "Accept": "application/json",
      "Authorization": apiKey
    },
    muteHttpExceptions: true
  };

  var response = UrlFetchApp.fetch(url, options);
  const responseCode = response.getResponseCode();
  if (responseCode < 200 || responseCode >= 300) {
    throw new Error(`CSFloat request failed with status ${responseCode}: ${response.getContentText()}`);
  }

  var responseData = response.getContentText();
  var json = JSON.parse(responseData);
  let csfloatSkinsSoldPastWeek = json["trades"]

  if (csfloatSkinsSoldPastWeek.length == 0) {
    return
  }
  let allSkins = []
  for (let skin of csfloatSkinsSoldPastWeek) {
    // console.log(skin)
    let skinDict = {
      name: skin.contract.item.market_hash_name,
      float: skin.contract.item.float_value,
      price: Number(skin.contract.price) / 100,
      count: 1,
      def_index: skin.contract.item.def_index,
      paint_index: skin.contract.item.paint_index
    }
    allSkins.push(skinDict)
  }

  allSkins = allSkins
    .filter(s => s.float !== undefined && s.float !== null)
    .sort((a, b) => a.name.localeCompare(b.name) || a.float - b.float);

  for (let skin of allSkins) {
    let range = getFloatRange(skin.name, skin.float)
    if (skin.float > 0.15 && skin.float < 0.17) {
      range = [0.15, 0.17]
    }
    skin.min_max_float = range
  }

  let skinsToCheck = []
  for (let skin of allSkins) {
    let last = skinsToCheck[skinsToCheck.length - 1]
    if (last && last.name == skin.name && last.min_max_float[1] == skin.min_max_float[1]) {
      if (skin.price > last.price) {
        last.price = skin.price
      }
      last.count = last.count + skin.count
    } else {
      skinsToCheck.push({ ...skin })
    }
  }

  let urlbase = "https://api.lis-skins.com/v1/market/search?game=csgo"

  const lisapiKey = scriptProperties.getProperty("LISSKINS_API_KEY");

  var headers = {
    "Authorization": lisapiKey,
    "Accept": "application/json"
  };

  var options = {
    "method": "get",
    "headers": headers,
    "muteHttpExceptions": true
  };

  const requests = skinsToCheck.map(skin => ({
    url: urlbase + `&names[]=${encodeURIComponent(skin.name)}&price_to=${skin.price / 1.125}&float_from=${skin.min_max_float[0]}&float_to=${skin.min_max_float[1]}`,
    ...options
  }));

  const responses = UrlFetchApp.fetchAll(requests);
  responses.forEach((response, i) => {
    const responseCode = response.getResponseCode();
    if (responseCode < 200 || responseCode >= 300) {
      throw new Error(`LIS Skins request failed with status ${responseCode}: ${response.getContentText()}`);
    }

    const json = JSON.parse(response.getContentText());
    if (json.data && json.data.length > 0) {
      skinsToCheck[i].good_buys = json.data;
    }
  });
  console.log(skinsToCheck)

  let header = ["Name", "Float Range", "Float", "CSF Sell Price / 1.125", "LIS Buy Price", "Count", "Factor", "LIS Link", "CSF Link"]
  let sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Buy List");
  sheet.clear();

  let sheetPut = [header]
  let skinsWithGoodBuys = skinsToCheck.filter(s => s.good_buys !== undefined && s.good_buys !== null)

  for (let skin of skinsWithGoodBuys) {
    const lisLink = lisLinkMaker(skin.name, skin.min_max_float);
    const csfLink = csfLinkMaker(skin.name, skin.min_max_float, skin.def_index, skin.paint_index);

    for (let buy of skin.good_buys) {
      sheetPut.push([skin.name, skin.min_max_float[0] + ", " + skin.min_max_float[1], buy.item_float, skin.price / 1.125, buy.price, skin.count, "", lisLink, csfLink])
    }
  }
  sheet.getRange(1, 1, sheetPut.length, header.length).setValues(sheetPut);
}

function lisLinkMaker(name, floatRange){
  let baseLink = "https://lis-skins.com/market/csgo/"
  let stattrak = ""
  let souvenir = ""
  let wear = ""

  if(name.includes("StatTrak™")){
    stattrak = "stattrak-"
    name = name.replace("StatTrak™ ", "")
  }

  if(name.includes("Souvenir")){
    souvenir = "souvenir-"
    name = name.replace("Souvenir ", "")
  }

  if(name.includes("Factory New")){
    wear = "factory-new"
  }else if(name.includes("Minimal Wear")){
    wear = "minimal-wear"
  }else if(name.includes("Field-Tested")){
    wear = "field-tested"
  }else if(name.includes("Well-Worn")){
    wear = "well-worn"
  }else if(name.includes("Battle-Scarred")){
    wear = "battle-scarred"
  }

  let noWear = name.split(" (")[0]
  let parts = noWear.split(" | ")
  let gun = parts[0].toLowerCase().split(" ").join("-")
  let skin = parts[1].toLowerCase().split(" ").join("-")

  baseLink += stattrak + souvenir + gun + "-" + skin + "-" + wear + "/"
  baseLink += `?float_to=${floatRange[1]}`

  return baseLink
}

function csfLinkMaker(name, floatRange, def_index, paint_index) {
  let category = 1

  if (name.includes("StatTrak™")) {
    category = 2
  } else if (name.includes("Souvenir")) {
    category = 3
  }

  let link = `https://csfloat.com/search?category=${category}`

  if (floatRange[0] > 0) {
    link += `&min_float=${floatRange[0]}`
  }
  link += `&max_float=${floatRange[1]}`
  link += `&def_index=${def_index}&paint_index=${paint_index}&sort_by=lowest_price&type=buy_now`

  return link
}