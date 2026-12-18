"""Leaf's knowledge base: 250 everyday questions (content/leaf_knowledge.md), fitted to this website.

The source file has four phrasings per question and one answer. This reads it, swaps in answers that point to
the real pages of this site (OVERRIDES), adds the words people actually type (EXTRA), and picks the best entry
for a question. src/lib/leafKnowledge.ts does exactly the same in the browser, tested with tests/leaf_kb_cases.json.

Order Leaf follows (route):
1. Crisis and safeguarding entries come first, so someone in danger always gets the safety answer.
2. Leaf's own topics (tools/build_leaf.py) when they match better, because they carry live parish details.
3. The best knowledge-base entry.
"""
from __future__ import annotations

import math
import re
from pathlib import Path

SOURCE = Path(__file__).resolve().parent.parent / "content" / "leaf_knowledge.md"

PRIORITY = {"Crisis support", "Safeguarding"}
PRIORITY_IDS = {"kb-0617", "kb-0621", "kb-0625", "kb-0629", "kb-0633"}  # Seedlings: secrets, meeting alone, gifts, other apps, mean messages

PREFIXES = ["can you help me with ", "what should i know about ", "could you explain ", "i have a question about ",
            "i need help with ", "i am worried about ", "what should i do about "]

STOP = set("""a an the and or but of to in on at for with about from by as into is are am be was were been being do does did
doing have has had can could would should will shall may might must i me my mine you your yours we us our it its this that
these those there here what whats when where why who whom whose which how whether if not no yes please help question know
explain need worried tell just really some any get go want wanting like so very also than then too much many more most
let lets im ive dont cant one way wants feel feels feeling feelings felt really""".split())

# Words people type for an entry, beyond the words of its title. A phrase (with a space) counts double.
EXTRA = {
    "kb-0001": ["who are you", "what are you"],
    "kb-0005": ["are you human", "are you a person", "are you real", "are you a robot", "are you a bot", "are you ai",
                "real person", "talking to a person", "talking to a human"],
    "kb-0009": ["why leaf", "called leaf", "named leaf"],
    "kb-0017": ["are you a priest", "are you clergy"],
    "kb-0021": ["do you sleep", "go to sleep", "always on"],
    "kb-0025": ["do you have feelings", "can you feel", "do you feel"],
    "kb-0033": ["remember me", "do you remember", "know who i am"],
    "kb-0045": ["dress code", "what should i wear", "what to wear", "how to dress", "head covering", "skirt"],
    "kb-0049": ["what time should i arrive", "how early", "come early", "arrive late", "running late"],
    "kb-0053": ["not orthodox", "non orthodox", "anyone come", "can visitors"],
    "kb-0057": ["kids", "children", "bring my baby", "toddler", "crying"],
    "kb-0061": ["chairs", "pews", "do i have to stand", "sit down", "can i sit"],
    "kb-0065": ["english", "greek", "slavonic", "what language"],
    "kb-0073": ["kiss the icon", "kissing icons", "sign of the cross", "cross myself"],
    "kb-0077": ["meet the priest", "talk to the priest", "speak with the priest", "meet father"],
    "kb-0101": ["how long", "how many hours", "long is"],
    "kb-0105": ["cancelled", "canceled", "cancel", "closed", "snow", "storm", "hurricane"],
    "kb-0113": ["when is confession", "confession times", "go to confession"],
    "kb-0117": ["add to my calendar", "add to calendar", "google calendar", "outlook", "apple calendar"],
    "kb-0121": ["take communion", "receive communion", "can i receive", "eucharist"],
    "kb-0125": ["antidoron", "blessed bread", "bread at the end"],
    "kb-0129": ["baptized", "baptised", "baptize", "baptism", "christening", "get baptized", "baptize my"],
    "kb-0141": ["get married", "wedding", "marry"],
    "kb-0145": ["unction", "holy oil", "anointing"],
    "kb-0149": ["bless my house", "bless my home", "house blessing", "home blessing", "bless our home"],
    "kb-0153": ["funeral", "plan a funeral"],
    "kb-0157": ["godparent", "godfather", "godmother", "sponsor"],
    "kb-0161": ["holy trinity", "three persons"],
    "kb-0165": ["who is jesus", "son of god"],
    "kb-0173": ["deification", "become like god"],
    "kb-0177": ["how are we saved", "how to be saved"],
    "kb-0185": ["nicene creed", "symbol of faith"],
    "kb-0201": ["start reading the bible", "where do i start", "begin reading", "new to the bible"],
    "kb-0217": ["beatitudes", "matthew 5"],
    "kb-0221": ["good samaritan"],
    "kb-0225": ["prodigal son"],
    "kb-0229": ["which bible", "what bible", "translation", "septuagint"],
    "kb-0233": ["todays readings", "daily readings", "readings today", "reading for today"],
    "kb-0237": ["study bible", "orthodox study bible"],
    "kb-0249": ["jesus prayer", "prayer rope", "komboskini", "chotki"],
    "kb-0253": ["dont know how to pray", "how do i pray", "how to pray"],
    "kb-0277": ["more prayers", "prayer book", "find prayers"],
    "kb-0281": ["virgin mary", "mother of god", "theotokos", "panagia"],
    "kb-0293": ["worship icons", "idol", "idolatry", "worship mary"],
    "kb-0297": ["patron saint", "who is the church named"],
    "kb-0301": ["name day", "nameday", "feast day of my saint"],
    "kb-0317": ["icon corner", "prayer corner", "home altar"],
    "kb-0321": ["easter", "pascha"],
    "kb-0325": ["christmas", "nativity of christ"],
    "kb-0329": ["epiphany", "theophany", "blessing of the waters"],
    "kb-0341": ["great lent", "lent"],
    "kb-0345": ["nativity fast", "advent", "christmas fast"],
    "kb-0349": ["sick and fasting", "fast if i am sick", "pregnant", "medication and fasting", "diabetic", "diabetes"],
    "kb-0357": ["old calendar", "new calendar", "julian", "revised julian"],
    "kb-0361": ["address", "where are you located", "where is the church"],
    "kb-0365": ["parking", "park"],
    "kb-0369": ["office hours", "office open"],
    "kb-0373": ["phone number", "call the church", "call the office"],
    "kb-0377": ["email address", "email the church", "email the office"],
    "kb-0381": ["wheelchair", "accessible", "ramp", "disability", "hearing loop", "elevator"],
    "kb-0385": ["who is the priest", "who is your priest", "rector", "pastor"],
    "kb-0389": ["diocese", "jurisdiction", "bishop", "metropolis", "archdiocese"],
    "kb-0393": ["parish history", "when was the church founded", "how old is the church"],
    "kb-0397": ["nearby churches", "other orthodox churches", "closest orthodox", "nearby parishes"],
    "kb-0401": ["watch live", "livestream", "live stream", "watch online"],
    "kb-0405": ["live right now", "streaming now", "is it live"],
    "kb-0409": ["stream not working", "stream working", "stream wont load", "stream is down", "video not working", "cant watch", "buffering", "black screen"],
    "kb-0413": ["past services", "recordings", "watch later", "missed the service", "replay"],
    "kb-0421": ["smart tv", "television", "chromecast", "roku"],
    "kb-0425": ["no sound", "cant hear", "sound problem", "audio"],
    "kb-0433": ["instead of going", "count as going", "watching instead"],
    "kb-0437": ["captions", "subtitles", "closed captioning"],
    "kb-0441": ["coffee hour", "fellowship hour", "lunch after"],
    "kb-0445": ["sunday school", "church school"],
    "kb-0449": ["choir", "sing in", "chanter", "chanting"],
    "kb-0453": ["volunteer", "help out", "serve at the church"],
    "kb-0457": ["festival", "greek festival", "food festival"],
    "kb-0461": ["bible study", "study group"],
    "kb-0465": ["youth group", "youth activities", "teens", "goya", "oca youth"],
    "kb-0469": ["bulletin", "newsletter"],
    "kb-0473": ["email list", "mailing list", "subscribe", "sign up for news"],
    "kb-0477": ["bring food", "potluck", "bring a dish"],
    "kb-0481": ["donate", "give online", "make a donation", "donation", "tithe", "stewardship"],
    "kb-0485": ["by check", "mail a check", "write a check"],
    "kb-0489": ["monthly donation", "recurring", "automatic giving"],
    "kb-0493": ["tax receipt", "donation receipt", "giving statement"],
    "kb-0501": ["donation failed", "payment failed", "card declined"],
    "kb-0505": ["refund"],
    "kb-0509": ["cant afford", "cant give", "money is tight"],
    "kb-0517": ["credit card", "card number", "pay you", "take payments"],
    "kb-0521": ["create an account", "make an account", "sign up", "register", "join the site"],
    "kb-0525": ["waiting for approval", "not approved", "account pending", "still pending"],
    "kb-0529": ["sign in", "log in", "login", "signin"],
    "kb-0533": ["forgot my password", "reset my password", "forgot password", "lost my password", "password"],
    "kb-0537": ["profile picture", "profile pic", "avatar", "change my picture"],
    "kb-0541": ["change my name", "change my username", "wrong name"],
    "kb-0545": ["switch parish", "change parish", "another parish", "different parish"],
    "kb-0549": ["delete my account", "close my account", "remove my account"],
    "kb-0553": ["sign out", "log out", "logout"],
    "kb-0557": ["same account", "one account", "other parish sites", "other parish websites"],
    "kb-0561": ["branches", "adult chat", "members chat"],
    "kb-0565": ["private message", "direct message", "dm", "message someone privately"],
    "kb-0569": ["report a post", "report a message", "flag a message", "flag a post", "inappropriate post"],
    "kb-0573": ["how long are messages kept", "messages deleted", "chat history", "old messages", "message retention"],
    "kb-0577": ["share my address", "share my phone", "post my number", "personal information"],
    "kb-0581": ["disagree", "argument", "arguing"],
    "kb-0585": ["need a ride", "ride to church", "carpool"],
    "kb-0589": ["advertise", "advertisement", "sell something", "promote my business"],
    "kb-0593": ["account paused", "paused", "suspended", "banned", "muted"],
    "kb-0597": ["who can see", "who reads", "is the chat private"],
    "kb-0601": ["youth account", "seedlings account", "account for my child", "account for my kid", "account for my son",
                "account for my daughter", "for my daughter", "for my son", "for my child", "for my kid"],
    "kb-0605": ["join seedlings", "adult in seedlings", "see the youth chat"],
    "kb-0609": ["my school", "school name"],
    "kb-0613": ["post a picture", "post a photo", "share a photo", "selfie"],
    "kb-0617": ["keep a secret", "keep it secret", "dont tell anyone", "our secret", "told me not to tell"],
    "kb-0621": ["meet alone", "meet up", "meet in person", "come to my house", "meet me"],
    "kb-0625": ["gave me a gift", "giving me gifts", "offered me gifts", "sent me money", "buy me"],
    "kb-0629": ["snapchat", "instagram", "whatsapp", "discord", "tiktok", "text me", "another app", "my number"],
    "kb-0633": ["mean message", "being mean", "bully", "bullying", "bullied", "picking on me"],
    "kb-0637": ["turning eighteen", "turned eighteen", "when i turn"],
    "kb-0641": ["report a leader", "report a youth leader", "report a teacher", "report a volunteer"],
    "kb-0645": ["report a priest", "report the priest", "report father", "report the bishop", "report clergy",
                "priest abused", "priest hurt", "bishop covering up", "cover up", "covering up"],
    "kb-0649": ["anonymous", "anonymously", "without my name", "will they know it was me"],
    "kb-0653": ["in danger", "emergency", "call the police", "unsafe right now"],
    "kb-0657": ["child abuse", "abusing a child", "abused child", "child is being hurt", "kid is being abused",
                "touched me", "touching me", "touched my"],
    "kb-0661": ["harassing me", "harassment", "harassed", "stalking", "wont leave me alone"],
    "kb-0665": ["spiritual abuse", "manipulat", "pressuring me", "obey him", "forced me"],
    "kb-0669": ["evidence", "screenshots", "proof", "misconduct"],
    "kb-0673": ["retaliation", "punished for reporting", "after i reported", "getting back at me"],
    "kb-0677": ["moderation decision", "why was my message removed", "message was removed", "appeal"],
    "kb-0681": ["lonely", "alone", "no friends", "isolated"],
    "kb-0685": ["anxious", "anxiety", "panic", "worried all the time", "nervous"],
    "kb-0689": ["depressed", "depression", "so sad", "hopeless"],
    "kb-0693": ["angry", "so mad", "furious", "anger"],
    "kb-0697": ["ashamed", "shame", "embarrassed", "guilty"],
    "kb-0701": ["overwhelmed", "too much going on", "stressed out", "stressed"],
    "kb-0705": ["rejected", "left out", "unwanted", "nobody likes me"],
    "kb-0709": ["jealous", "envy", "envious"],
    "kb-0713": ["spiritually dry", "cant pray", "prayer feels empty", "far from god", "feel nothing when i pray"],
    "kb-0717": ["exhausted", "so tired", "burned out", "burnt out", "worn out"],
    "kb-0721": ["suicide", "suicidal", "kill myself", "end my life", "want to die", "dont want to live",
                "better off dead", "end it all"],
    "kb-0725": ["hurt myself", "harm myself", "cut myself", "self harm", "selfharm", "cutting myself"],
    "kb-0729": ["already hurt myself", "i cut myself", "injured myself", "i hurt myself"],
    "kb-0733": ["overdose", "overdosed", "too many pills", "took too much", "too much medication", "took all my pills"],
    "kb-0737": ["friend wants to die", "friend is suicidal", "friend threatening suicide", "friend wants to kill",
                "friend said they want to die", "friend talking about suicide"],
    "kb-0741": ["not safe at home", "unsafe at home", "scared at home", "afraid to go home", "scared to go home",
                "hits me", "hitting me", "beats me"],
    "kb-0745": ["threatened me", "threatening me", "someone threatened", "being threatened"],
    "kb-0749": ["hurt someone", "hurt somebody", "kill someone", "kill somebody", "hurt people", "hurt him", "hurt her",
                "hurt them"],
    "kb-0753": ["afraid to ask for help", "scared to ask for help", "dont know how to ask for help"],
    "kb-0757": ["prayer for a crisis", "pray for my safety", "prayer to stay safe"],
    "kb-0761": ["lost my", "passed away", "died", "grieving", "grief", "death of my"],
    "kb-0765": ["is sick", "in the hospital", "is ill", "has cancer"],
    "kb-0769": ["hospital visit", "visit me in the hospital", "priest to visit", "visit my"],
    "kb-0773": ["diagnosis", "diagnosed"],
    "kb-0777": ["chronic pain", "always in pain", "constant pain"],
    "kb-0781": ["miscarriage", "lost the baby", "lost our baby", "stillbirth"],
    "kb-0785": ["memorial service", "panikhida", "parastas", "forty day"],
    "kb-0789": ["caregiver", "caring for my", "taking care of my"],
    "kb-0793": ["afraid of dying", "afraid to die", "scared of death", "fear of death"],
    "kb-0797": ["pray for the dead", "pray for the departed", "memory eternal", "pray for someone who died"],
    "kb-0801": ["money problems", "cant pay", "bills", "broke", "rent"],
    "kb-0805": ["lost my job", "laid off", "fired", "unemployed"],
    "kb-0809": ["job interview", "interview"],
    "kb-0813": ["exam", "test tomorrow", "finals", "studying"],
    "kb-0817": ["family fight", "fighting with my", "my parents", "family problems"],
    "kb-0821": ["marriage problems", "my husband", "my wife", "divorce", "marriage difficulties"],
    "kb-0825": ["forgive", "forgiveness", "hard to forgive"],
    "kb-0829": ["big decision", "hard decision", "cant decide", "difficult decision"],
    "kb-0833": ["help my neighbor", "help a neighbor", "help a friend"],
    "kb-0837": ["grateful", "thankful", "gratitude"],
    "kb-0841": ["doubt", "doubting", "is god real", "does god exist", "dont believe"],
    "kb-0845": ["why does god allow", "why is there suffering", "suffering", "bad things happen"],
    "kb-0849": ["unanswered prayer", "god didnt answer", "prayers not answered", "god isnt listening"],
    "kb-0853": ["become orthodox", "convert", "catechumen", "join the church", "joining the church"],
    "kb-0857": ["im muslim", "im jewish", "im hindu", "im buddhist", "im atheist", "another religion", "not christian"],
    "kb-0861": ["catholic", "the pope", "filioque"],
    "kb-0865": ["protestant", "baptist", "evangelical", "lutheran", "methodist"],
    "kb-0869": ["science", "evolution", "big bang"],
    "kb-0873": ["god hates me", "god hate me", "god is angry with me", "god punishing me"],
    "kb-0877": ["am i saved", "will i go to heaven", "going to hell"],
    "kb-0881": ["post an announcement", "add an announcement", "add an event"],
    "kb-0885": ["urgent notice", "post a notice", "cancel a service", "emergency notice"],
    "kb-0889": ["change service times", "edit the schedule", "change the schedule", "edit service times"],
    "kb-0893": ["approve members", "approve a member", "approve accounts", "approve someone"],
    "kb-0897": ["change a role", "edit roles", "make someone a", "promote someone"],
    "kb-0901": ["time away", "day off", "vacation", "sick day", "clergy calendar", "away calendar"],
    "kb-0905": ["review prayers", "approve prayers", "add a prayer", "remove a prayer"],
    "kb-0909": ["turn off leaf", "disable leaf", "turn leaf off", "shut off leaf"],
    "kb-0913": ["appoint safeguarding", "safeguarding person", "change the safeguarding"],
    "kb-0917": ["support ticket", "tech support", "technical support", "contact support"],
    "kb-0921": ["text size", "bigger text", "larger text", "font size", "too small to read", "make the text bigger"],
    "kb-0925": ["print", "printer", "printable"],
    "kb-0929": ["change the language", "other languages", "translate"],
    "kb-0933": ["hide leaf", "hide you", "go away", "close leaf", "get rid of you"],
    "kb-0937": ["broken link", "link doesnt work", "link is broken", "page not found"],
    "kb-0941": ["slow", "loading slowly", "takes forever", "wont load"],
    "kb-0945": ["calendar file", "ics", "download the calendar"],
    "kb-0949": ["missing event", "event is missing", "not on the calendar", "cant find the event"],
    "kb-0953": ["form not working", "wont submit", "cant submit", "submit button"],
    "kb-0957": ["change my settings", "can you change", "do it for me"],
    "kb-0969": ["good night", "goodnight"],
    "kb-0973": ["thank you", "thanks", "thank u"],
    "kb-0977": ["bye", "goodbye", "see you later", "see ya"],
    "kb-0981": ["tell me a joke", "joke", "something funny", "make me laugh"],
    "kb-0985": ["fun fact", "tell me something interesting"],
    "kb-0989": ["can you dance", "dance"],
    "kb-0993": ["coffee", "do you like"],
    "kb-0997": ["bless me", "give me a blessing"],
}

# Answers that point to this website's real pages and settings. {name} is filled in from the parish settings.
OVERRIDES = {
    "kb-0001": "I'm Leaf, {parishName}'s automated helper (a computer program, not a person). I can help you find your way around parish life.",
    "kb-0013": "I can help with service times, directions, the livestream, fasting and feasts, prayers the clergy have approved, your account, and reporting a problem with the website. Say \"what can you do\" for the full list.",
    "kb-0021": "No bedtime for this little leaf! I'm here whenever the website is open.",
    "kb-0033": "I only know what's in this conversation. I don't keep a memory of you between visits.",
    "kb-0041": "You're welcome to come! [Plan a Visit](#/visit) has directions and what to expect. The next service is {nextService}.",
    "kb-0065": "[Services](#/services) lists the services, and the office can tell you which languages are used: {phone}.",
    "kb-0077": "Introduce yourself after the service, or call the office at {phone} to set a time. {priest}",
    "kb-0081": "The next service is {nextService}. The full schedule is on [Services](#/services).",
    "kb-0085": "The weekly schedule is on [Services](#/services):\n{schedule}\nCheck there for holiday changes.",
    "kb-0101": "It depends on the service: Vespers is usually about an hour and the Divine Liturgy about an hour and a half. The office can tell you more: {phone}.",
    "kb-0105": "{notice}",
    "kb-0109": "[Services](#/services) lists the weekday services and special days:\n{schedule}",
    "kb-0113": "Confession is heard after Saturday Vespers, or by appointment with the priest: {phone} or {email}.",
    "kb-0117": "On [Services](#/services), press **Add to calendar** and choose Google, Apple or Outlook.",
    "kb-0149": "The office can set up a house blessing: {phone} or {email}. Theophany season, after January 6, is the traditional time.",
    "kb-0233": "Today's readings are here: [daily readings]({readingsLink}).",
    "kb-0237": "[Resources](#/resources) lists the study Bibles and reading guides the parish recommends.",
    "kb-0277": "Ask me for one, like \"a prayer for my exam\" or \"a prayer for my mother's surgery\", and I'll share a prayer the clergy have approved. [Resources](#/resources) has more.",
    "kb-0297": "[About](#/about) tells the story of the parish and its patron saint.",
    "kb-0321": "Pascha celebrates Christ's resurrection. This year it is on {pascha}. Check [Services](#/services) for Holy Week.",
    "kb-0345": "The Nativity Fast prepares for Christ's Nativity. {currentFast}",
    "kb-0353": "{currentFast} Fasting rules are applied with pastoral care, so ask your priest what is right for you. {today}",
    "kb-0357": "Some parishes keep the Revised Julian calendar and some the Julian, which moves the fixed feasts by 13 days. [Services](#/services) uses this parish's own dates.",
    "kb-0361": "We're at {address}. [Get directions]({mapsLink}).",
    "kb-0365": "[Plan a Visit](#/visit) has the parking details.",
    "kb-0369": "The office hours are {officeHours}. Holidays may differ.",
    "kb-0373": "The parish office number is {phone}.",
    "kb-0377": "The parish office email is {email}.",
    "kb-0381": "[Plan a Visit](#/visit) has the visiting details. For a wheelchair, hearing help or anything else, call the office at {phone} so they can get ready for you.",
    "kb-0385": "{priest} More on [About](#/about).",
    "kb-0389": "[About](#/about) lists the parish's diocese and jurisdiction.",
    "kb-0393": "[About](#/about) tells the parish's history.",
    "kb-0397": "[Nearby Parishes](#/nearby) links to neighboring Orthodox parishes and their websites.",
    "kb-0401": "{streamInfo} Open [Watch Live](#/live).",
    "kb-0405": "{streamInfo}",
    "kb-0409": "Try refreshing the page, or open the stream on the parish's YouTube channel from [Watch Live](#/live). If it still doesn't work, tell me \"report a problem\".",
    "kb-0413": "[Watch Live](#/live) shows past services when the parish has kept them.",
    "kb-0421": "Open the parish's YouTube channel in the YouTube app on your TV. The link is on [Watch Live](#/live).",
    "kb-0429": "Each parish streams on its own website. [Nearby Parishes](#/nearby) links to neighboring parishes, and their sites show their own livestreams.",
    "kb-0441": "Coffee hour follows the Sunday Liturgy. It's a good chance to meet people. More on [Parish Life](#/life).",
    "kb-0445": "[Parish Life](#/life) has church school details, or ask the office: {phone}.",
    "kb-0449": "[Parish Life](#/life) tells you about the choir, or ask the office to put you in touch with the choir director: {phone}.",
    "kb-0453": "[Parish Life](#/life) lists ways to help, with who to contact.",
    "kb-0457": "Festivals and events are on [Parish Life](#/life) and in the announcements on the [Home page](#/).",
    "kb-0461": "[Parish Life](#/life) has the study group and when it meets.",
    "kb-0465": "[Parish Life](#/life) lists youth activities. A youth leader the parish approved runs them.",
    "kb-0469": "The latest bulletin is on [Parish Life](#/life).",
    "kb-0473": "Announcements are on the [Home page](#/) and in the bulletin on [Parish Life](#/life). The office can tell you about email updates: {email}.",
    "kb-0481": "Use [Give](#/give) to reach the parish's donation page.",
    "kb-0485": "Make the check out to {parishName} and mail it to {address}. The office can confirm: {phone}.",
    "kb-0489": "[Give](#/give) leads to the parish's donation page, which has monthly giving if the parish offers it.",
    "kb-0493": "Ask the parish office for a giving statement: {email}.",
    "kb-0497": "Ask the parish office what options there are: {email}.",
    "kb-0505": "Contact the parish office about a refund: {email}.",
    "kb-0513": "Ask the parish office or the parish council for the stewardship report: {email}.",
    "kb-0517": "I don't take payments, and I never need your card details. Please use the official [Give](#/give) page.",
    "kb-0521": "Press **Account** at the top and choose Create an account. Someone at the parish approves each new account.",
    "kb-0525": "Someone at the parish reviews each new account. If it's taking a while, contact the office: {phone} or {email}.",
    "kb-0529": "Press **Account** at the top and sign in with your username and password.",
    "kb-0533": "Contact the parish office to reset it: {email}. Never send your password to me or post it in the chat.",
    "kb-0537": "Open **Account**, then **Profile**, and choose a new picture.",
    "kb-0541": "Ask the parish office to change the name on your account: {email}.",
    "kb-0545": "Your account works on every parish website built from this template. Sign in on the other parish's website and press **Request to join**. Once its clergy approve you, it becomes your parish: you get its chat and leave {parishName}'s. Seedlings accounts move with their parent.",
    "kb-0549": "Ask the parish office to close your account: {email}.",
    "kb-0553": "Use **Sign out** on your [Account](#/account) page, especially on a shared device.",
    "kb-0557": "Yes. Your account works on every parish website built from this template, but you belong to one parish at a time. On another parish's site you're a visitor: its chat is for its own members. To move, press **Request to join** there; once its clergy approve, you get its chat and leave your old parish's.",
    "kb-0561": "Branches is the chat for members of {parishName} who are 18 or older, once the parish approves their account. Only this parish's members can see it. A member of another parish can ask to join {parishName} from the Account page.",
    "kb-0565": "There are no private messages. Members talk in the parish's chat rooms, where moderators and I help keep things kind.",
    "kb-0569": "Use the flag on the message. A moderator will review it.",
    "kb-0573": "Messages leave the chat after 30 days. The parish keeps a private copy for a year in case it's needed for a safety or legal matter, and reports are kept for at least a year.",
    "kb-0593": "Contact the parish office and someone will review it: {email}.",
    "kb-0597": "Only approved members of {parishName} in that room, and the parish's moderators. Members of other parishes can't see it.",
    "kb-0601": "A parent or guardian opens **Account**, then presses the 🌱 + button to add a Seedlings account. A youth leader approves it.",
    "kb-0605": "Seedlings is only for young people and the youth leaders the parish has approved.",
    "kb-0617": "You don't have to keep a secret that makes you uncomfortable. Tell a parent, a trusted adult or the parish safeguarding person: {safeguarding}. You can also type /concern in the chat.",
    "kb-0621": "Don't agree to meet anyone alone. Tell a trusted adult, flag the message, and type /concern in the chat so the safeguarding person knows.",
    "kb-0629": "Don't move the conversation to another app, even if someone asks. Flag the message and tell a trusted adult or the safeguarding person: {safeguarding}.",
    "kb-0637": "Ask the parish office about moving to an adult account when you turn 18: {email}.",
    "kb-0641": "You can tell the parish safeguarding person in confidence: {safeguarding}, or type /concern in the chat. If the concern is about that person or the clergy, you can go outside the parish:\n{outsideHelp}",
    "kb-0645": "You don't have to go through the parish. You can contact:\n{outsideHelp}\nYou can also tell the parish safeguarding person, who is independent of the clergy: {safeguarding}. No one at the parish can stop you from reporting.",
    "kb-0649": "I can't promise you'll stay anonymous. A concern goes only to the safeguarding person, never to the room. Some outside hotlines let you report without your name:\n{outsideHelp}",
    "kb-0653": "Move to a safer place if you can and call 911 now.",
    "kb-0657": "If a child is in danger right now, call 911. To report suspected abuse:\n{outsideHelp}\n{reportingDuty}",
    "kb-0661": "Flag the messages, stop replying if it feels unsafe, and tell the safeguarding person: {safeguarding}.",
    "kb-0665": "No one should use spiritual authority to pressure you into secrecy or anything unsafe. You can talk in confidence with the safeguarding person ({safeguarding}) or someone outside the parish:\n{outsideHelp}",
    "kb-0669": "Keep the messages safe, don't share them around, and send them through /concern or to the safeguarding person: {safeguarding}. Reports and concerns can't be deleted by anyone at the parish.",
    "kb-0673": "No one may punish you for reporting. Tell the safeguarding person ({safeguarding}) or someone outside the parish:\n{outsideHelp}",
    "kb-0681": "I'm sorry you're feeling alone. Could you call someone you trust today? Coffee hour after the Sunday Liturgy is also a good place to meet people.",
    "kb-0757": "Lord, protect me and help me reach someone who can keep me safe. Amen. Please also call or text 988, or call 911 if you're in danger right now.",
    "kb-0769": "Call the parish office to ask for a visit: {phone}. The priest can bring Communion to the hospital.",
    "kb-0853": "Talk with the priest about becoming a catechumen. There's no rush. {priest} The office: {phone}.",
    "kb-0881": "Open **Parish office**, then **Announcements & events**.",
    "kb-0885": "Open **Parish office**, write the urgent notice and pick the last day it should show. It appears at the top of every page right away.",
    "kb-0889": "Open **Parish office**, then **Services & calendar**. Changes show on the public schedule after you save.",
    "kb-0893": "Open **Parish office**, then **Inbox**, to approve new members. Check that you know who they are first.",
    "kb-0897": "Open **Parish office**, then **People & roles**. You can only change people below you in the parish's order.",
    "kb-0901": "Use the clergy calendar on the **Parish office** dashboard. Others see only \"Away\", so you don't need to give a reason.",
    "kb-0905": "Open **Parish office**, then **Leaf and prayers**, to approve, edit, add or remove prayers.",
    "kb-0909": "Open **Parish office**, then **Leaf and prayers**, and turn Leaf off. The chat's safety checks keep running.",
    "kb-0913": "The rector or bishop appoints the safeguarding person in **Parish office**, then **Settings**. Choose someone independent of the clergy and not a parent of a Seedlings member.",
    "kb-0917": "Tell me \"I want to report a problem\" and I'll walk you through sending it. Don't include passwords.",
    "kb-0921": "Use **A−**, **A** or **A+** at the top of the page. Your browser remembers it.",
    "kb-0925": "Use **Print this page** at the bottom of the page.",
    "kb-0929": "Write to me in your language, or say \"switch to Greek\". The Google Translate link at the top shows the whole page in your language.",
    "kb-0933": "Use the hide button on my window. **Show Leaf** at the bottom of the page brings me back.",
    "kb-0937": "Try refreshing the page. If it's still broken, tell me \"report a problem\" and I'll send it on.",
    "kb-0941": "Check your connection and try again. If it keeps happening, tell me \"report a problem\".",
    "kb-0945": "Press **Add to calendar** and choose Apple or Outlook to download the file, then open it.",
    "kb-0949": "Check [Services](#/services) and [Parish Life](#/life). If an event is missing, contact the office: {email}.",
    "kb-0953": "Check that every required box is filled in and that you're online. Don't keep resending personal details.",
    "kb-0957": "I can tell you how, but I can't change settings myself.",
    "kb-0961": "Hello! Welcome to {parishName}. How can I help?",
}

# Entries that give way to one of Leaf's own topics when that topic matches too, because the topic's answer carries
# more (the whole schedule, the stream and Communion for the homebound, the report walk-through).
DEFER = {"kb-0081": "services", "kb-0085": "services", "kb-0113": "confession", "kb-0129": "sacraments",
         "kb-0233": "readings", "kb-0401": "livestream", "kb-0937": "support"}

# The prompt titles from the source, where the title would read oddly on its own.
SUBJECTS = {"kb-0237": "a study Bible"}


def normalize(text: str) -> str:
    return " " + re.sub(r"[^a-z]+", " ", text.lower().replace("’", "'").replace("'", "")).strip() + " "


def stem(w: str) -> str:
    """A small, predictable stemmer: plural s, then -ing/-ed, then a final e (arrive, arriving -> arriv)."""
    if len(w) > 4 and w.endswith("ies"):
        w = w[:-3] + "y"
    elif len(w) > 3 and w.endswith("s") and not w.endswith("ss"):
        w = w[:-1]
    if len(w) > 5 and w.endswith("ing"):
        w = w[:-3]
    elif len(w) > 4 and w.endswith("ed"):
        w = w[:-2]
    if len(w) > 3 and w.endswith("e"):
        w = w[:-1]
    return w


def content_stems(text: str) -> list[str]:
    out = []
    for w in normalize(text).split():
        if w in ("yourself", "myself"):
            w = "myself"
        elif w in STOP:
            continue
        s = stem(w)
        if s not in out:
            out.append(s)
    return out


def subject_of(question: str) -> str:
    q = question.strip().rstrip("?.!")
    low = q.lower()
    for p in PREFIXES:
        if low.startswith(p):
            return q[len(p):]
    return q


def parse(text: str) -> list[dict]:
    """The entries of the source file, one per answer, with the overrides and extra words applied."""
    entries, category, lines = [], None, text.split("\n")
    for i, line in enumerate(lines):
        if line.startswith("## "):
            category = line[3:].strip()
            continue
        m = re.match(r"\*\*leaf-(\d+) — (.*)\*\*$", line)
        if not m:
            continue
        number, question, answer = int(m.group(1)), m.group(2).strip(), lines[i + 1].strip()
        if (number - 1) % 4:
            entries[-1]["examples"].append(question)
            continue
        eid = f"kb-{number:04d}"
        subject = SUBJECTS.get(eid, subject_of(question))
        entries.append({"id": eid, "category": category, "subject": subject, "examples": [question],
                        "answer": OVERRIDES.get(eid, answer), "words": content_stems(subject),
                        "phrases": [normalize(k).strip() for k in EXTRA.get(eid, []) if " " in normalize(k).strip()],
                        "keywords": [stem(normalize(k).strip()) for k in EXTRA.get(eid, []) if " " not in normalize(k).strip()],
                        "terms": [normalize(k).strip() for k in EXTRA.get(eid, [])],
                        "priority": category in PRIORITY or eid in PRIORITY_IDS, "defer": DEFER.get(eid)})
    return entries


# Placeholders in the source file, renamed to the values Leaf already fills in.
PLACEHOLDERS = {"next_service": "nextService", "parish_address": "address", "office_hours": "officeHours",
                "office_phone": "phone", "office_email": "email", "live_status": "streamInfo", "urgent_notice": "notice"}


def load(path: Path = SOURCE) -> list[dict]:
    entries = parse(path.read_text(encoding="utf-8"))
    for e in entries:
        e["answer"] = re.sub(r"\{(\w+)\}", lambda m: "{" + PLACEHOLDERS.get(m.group(1), m.group(1)) + "}", e["answer"])
        e["answer"] = e["answer"].replace("Abraham’s Tree", "{parishName}").replace("Abraham's Tree", "{parishName}")
    return entries


def score(question: str, entry: dict) -> float:
    """Phrases count 2, a word of the title or an extra word 1. An entry only counts when a phrase matched or enough
    of its title's words did (both of two, two of three, three of four...)."""
    clean = normalize(question)
    words = set(content_stems(question))
    phrase = sum(2 for p in entry["phrases"] if f" {p} " in clean)
    title = sum(1 for w in entry["words"] if w in words)
    hits = [k for k in entry["keywords"] if k in words]
    extra = sum(1 for k in hits if k not in entry["words"])
    need = math.ceil(0.6 * len(entry["words"])) if entry["words"] else 99
    # A word people use for this answer (its own list) is enough with one fewer word of the title.
    if not phrase and title < need and not (hits and (title + extra >= need - 1 or entry["priority"] or entry.get("loose"))):
        return 0
    return phrase + title + extra


def best_intent(question: str, entries: list[dict]) -> tuple[str | None, float]:
    best, best_score = None, 0.0
    for e in entries:
        s = score(question, e)
        if s > best_score:
            best, best_score = e, s
    return (best["id"], best_score) if best else (None, 0.0)


HUMOR = {"kb-0037", "kb-0981", "kb-0989", "kb-0993"}


def reviewed_knowledge(entries: list[dict], review: dict | None = None, only_approved: bool = False,
                       humor: bool = True) -> list[dict]:
    """The entries after the clergy's review, the same as src/lib/leafKnowledge.ts: edits apply, disabled ones are
    left out, and with only_approved only approved ones are used. Safety answers (crisis, safeguarding, Seedlings
    safety) can't be edited or turned off by anyone at the parish, so a concern can always reach someone."""
    review = review or {}
    approved, disabled, edited = set(review.get("approved", [])), set(review.get("disabled", [])), review.get("edited", {})
    out = []
    for e in entries:
        if e["priority"]:
            out.append(e)
            continue
        if e["id"] in disabled or (only_approved and e["id"] not in approved) or (not humor and e["id"] in HUMOR):
            continue
        text = (edited.get(e["id"]) or {}).get("answer")
        out.append({**e, "answer": text} if text else e)
    out += [{**e, "priority": False} for e in review.get("added", []) if e["id"] not in disabled]
    return out


EXPLAIN = re.compile(r"^\s*(what is|whats|what are|what does|why|explain|tell me about|who is|who was|meaning of)\b", re.I)


def route(question: str, entries: list[dict], topic: tuple[str | None, float]) -> tuple[str, str] | None:
    """('kb', id), ('topic', id) or None, given the knowledge base and the best of Leaf's own topics with its score."""
    kid, ks = best_intent(question, entries)
    k = next((e for e in entries if e["id"] == kid), None)
    tid, ts = topic
    if k and k["priority"]:
        return ("kb", kid)
    if tid and k and k.get("defer") == tid:
        return ("topic", tid)
    full = bool(k and k["words"] and set(k["words"]) <= set(content_stems(question)))
    if k and (ks > ts or (ks == ts and (full or EXPLAIN.search(question)))):
        return ("kb", kid)
    if tid:
        return ("topic", tid)
    return ("kb", kid) if k else None


if __name__ == "__main__":
    import sys
    sys.path.insert(0, str(Path(__file__).parent))
    import build_leaf
    entries = load()
    q = " ".join(sys.argv[1:])
    r = route(q, entries, build_leaf.best_topic_scored(q))
    print(r)
    if r and r[0] == "kb":
        print(next(e for e in entries if e["id"] == r[1])["answer"])


# ---------- understanding typos, near misses and follow-ups (the same as src/lib/leafKnowledge.ts) ----------

def edit_distance(a: str, b: str) -> int:
    d = [[i] + [0] * len(b) for i in range(len(a) + 1)]
    for j in range(len(b) + 1):
        d[0][j] = j
    for i in range(1, len(a) + 1):
        for j in range(1, len(b) + 1):
            cost = 0 if a[i - 1] == b[j - 1] else 1
            d[i][j] = min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
            if i > 1 and j > 1 and a[i - 1] == b[j - 2] and a[i - 2] == b[j - 1]:
                d[i][j] = min(d[i][j], d[i - 2][j - 2] + 1)
    return d[len(a)][len(b)]


def vocabulary(entries: list[dict], extra_words: list[str] | None = None) -> dict[str, str]:
    words: dict[str, str] = {}

    def add(text: str) -> None:
        for w in normalize(text).split():
            if w not in STOP and len(w) > 2 and stem(w) not in words:
                words[stem(w)] = w
    for e in entries:  # the words as people write them, not their stems
        add(e["subject"])
        for t in e.get("terms", []):
            add(t)
    for w in extra_words or []:
        add(w)
    return words


def correct(question: str, vocab: dict[str, str]) -> str:
    out = []
    for w in normalize(question).split():
        if w in STOP or len(w) < 4 or stem(w) in vocab:
            out.append(w)
            continue
        most = 2 if len(w) >= 7 else 1
        if any(abs(len(x) - len(w)) <= 1 and edit_distance(w, x) <= 1 for x in STOP):
            out.append(w)  # "ther", "wher": a small word mistyped, which matching ignores anyway
            continue
        best, best_d = None, most + 1
        for key, word in vocab.items():
            if abs(len(word) - len(w)) > most + 1:
                continue
            dist = min(edit_distance(w, word), edit_distance(stem(w), key))
            if best is None or dist < best_d or (dist == best_d and _better(w, word, best)):
                best, best_d = word, dist
        out.append(best if best and best_d <= most else w)
    return " ".join(out)


def _better(w: str, word: str, best: str) -> bool:
    """Between two equally close words: the one starting with the same letter, then the shorter, then A to Z."""
    a, b = word[0] == w[0], best[0] == w[0]
    if a != b:
        return a
    return len(word) < len(best) or (len(word) == len(best) and word < best)


GENERIC = {"parish", "church", "orthodox", "leaf"}


def near_misses(question: str, entries: list[dict], most: int = 3) -> list[dict]:
    words = set(content_stems(question)) - GENERIC  # "parish" alone says little
    clean = normalize(question)
    scored = []
    for e in entries:
        if e["priority"]:
            continue
        s = (sum(1 for w in e["words"] if w in words) + sum(1 for k in e["keywords"] if k in words)
             + 2 * sum(1 for p in e["phrases"] if f" {p} " in clean))
        if s > 0:
            scored.append((s, e))
    scored.sort(key=lambda x: -x[0])  # stable, like the site's sort
    return [e for _, e in scored[:most]]


FOLLOW_UP = re.compile(r"^\s*(and|what about|how about|what if|also|and on|then)\b", re.I)


def is_follow_up(question: str) -> bool:
    return bool(FOLLOW_UP.search(question)) or len(normalize(question).split()) <= 2
