"""All texts of the pages for search engines. Plain words, short sentences."""
PIPS={1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]}
def die(n): return '<span class="die"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x=".8" y=".8" width="22.4" height="22.4" rx="3.6" fill="#fff" stroke="#000" stroke-width="1.6"/>'+''.join(f'<circle cx="{6+i%3*6}" cy="{6+i//3*6}" r="2.2" fill="{"#D8281E" if n==1 else "#000"}"/>' for i in PIPS[n])+f'</svg><span class="sr-only">Gooi je {n}: </span></span>'
def sentence(parts): return ''.join(f'<b>{t}</b>' if i%2 else t for i,t in enumerate(parts))
def tasks(Z, heading='h3'):
    N={1:'Ronde 1: verzamelen',2:'Ronde 2: ruilen',3:'Ronde 3: stelen'}; I={1:'Alle cadeautjes liggen in het midden. Speel door tot het midden leeg is.',2:'Zet de timer op 30 minuten. Gaat hij af? Open alles wat nog dicht is. Dan begint ronde 3.',3:'Alles is nu open. De timer is geheim: 15 tot 25 minuten. Gaat hij af? Alles op jouw plek is van jou.'}
    return ''.join(f'<{heading} class="k{r}">{N[r]}</{heading}><p>{I[r]}</p><ol class="throws k{r}">'+''.join(f'<li>{die(n)}<span>{sentence(z)}</span></li>' for n,z in enumerate(Z[str(r)],1))+'</ol>' for r in(1,2,3))
def faq(v): return ''.join(f'<h3>{q}</h3><p>{a}</p>' for q,a in v)
A=lambda h,t:f'<a href="{h}">{t}</a>'
HOME_FAQ=[
 ('Met hoeveel mensen speel je het?','Het leukst is een groep van ongeveer 6 tot 12 mensen. Wij speelden het met 11.'),
 ('Hoe lang duurt het spel?','Ongeveer anderhalf uur. Ronde 1 duurt zo’n 45 minuten, ronde 2 duurt 30 minuten en ronde 3 duurt 15 tot 25 minuten.'),
 ('Hoeveel cadeautjes neem je mee?','Drie per persoon, ingepakt. Spreek samen een bedrag af, bijvoorbeeld €10 tot €15 per cadeautje. Goedkoper kan ook.'),
 ('Hoe kom ik aan actiekaarten?','Download de gratis pdf en print ze. Er zitten 27 actiekaarten in en 14 kaartjes met de spelregels. Geen printer? Gooi bij een 1 gewoon opnieuw.'),
 ('Zien alle telefoons hetzelfde?','Alleen de telefoons in jouw spel. Andere bezoekers hebben een eigen timer en dobbelsteen. Zitten jullie op dezelfde wifi? Dan vraagt de site of je meedoet. Anders tik je op Samen spelen en laat je de anderen de code scannen.'),
 ('Kan het ook met Sinterklaas of op een verjaardag?','Ja. De regels blijven hetzelfde. Kijk bij het Sinterklaas dobbelspel en het cadeau dobbelspel voor tips.'),
 ('Kan het ook zonder lopen?','Ja. Zet Zonder lopen aan op de beginpagina. Dan blijft iedereen zitten en geven jullie de cadeautjes door. Er is ook een aparte pdf met die regels.'),
 ('Is er een app?','Je hoeft niks te downloaden. Je kunt deze site wel op je beginscherm zetten, dan werkt hij als een app. Tik daarvoor op Zet op je beginscherm.'),
 ('Krijg ik een melding als de tijd om is?','Ja, als je meldingen aanzet. Je krijgt dan een bericht, ook als je telefoon op slot is.'),
 ('Kost het iets?','Nee. De website is gratis en je hebt geen account nodig.')]
# the game without walking
SEATED_FAQ=[
 ('Kun je midden in het spel wisselen?','Ja. Zet Zonder lopen aan bij Uitleg. De timer loopt gewoon door.'),
 ('Hoe lang duurt het spel zonder lopen?','Net zo lang als het gewone spel: ongeveer anderhalf uur. Wil je korter? Neem dan 2 cadeautjes per persoon, of sla ronde 3 over.'),
 ('Is het aftellen in ronde 3 niet te eng?','De laatste 2 minuten zijn met opzet een beetje eng, met geluid erbij. Wil je dat niet? Zet dan zelf een wekker op 20 minuten.'),
 ('Kan iemand meedoen die slecht ziet?','Ja. De dobbelsteen op deze site leest de opdracht hardop voor.')]
SINTERKLAAS_FAQ=[
 ('Hoeveel cadeautjes heb je nodig voor het Sinterklaas dobbelspel?','Reken op 3 cadeautjes per persoon. Met 6 mensen liggen er dus 18 in de zak.'),
 ('Hoe lang duurt het?','Met alle drie de rondes ongeveer anderhalf uur. Zonder ronde 3 ben je in iets meer dan een uur klaar.'),
 ('Kun je het spelen zonder actiekaarten?','Ja. Gooi je een 1? Gooi dan opnieuw.')]
PRESENT_FAQ=[
 ('Is een kado dobbelspel hetzelfde als een cadeau dobbelspel?','Ja. Het heet ook wel cadeautjesspel, pakjesspel of dobbelspel met cadeautjes. Je gooit, je doet de opdracht en je hoopt op het mooiste cadeau.'),
 ('Wat als iemand met lege handen eindigt?','Heb je er minder dan 2? Dan steel je aan het eind van wie de meeste heeft. Zo gaat iedereen met iets naar huis.'),
 ('Wat doe je met je eigen cadeautje?','Krijg je je eigen cadeautje terug? Dan ruil je het met iemand.')]
PRINT='<h2>Gratis printen</h2><p>Alles zit in één pdf: 27 actiekaarten, 14 kaartjes met de spelregels en een groot blad met de uitleg. Print dubbelzijdig, knip en speel.</p><p><a class="secondary" href="/kerst-dobbelspel.pdf" download>Download de pdf</a></p>'
PRINT_SEATED='<h2>Gratis printen</h2><p>In deze pdf staan de regels zonder lopen: 27 actiekaarten, 14 kaartjes met de spelregels en een groot blad met de uitleg.</p><p><a class="secondary" href="/kerst-dobbelspel-zonder-lopen.pdf" download>Pdf zonder lopen</a></p><p>Heb je de gewone kaarten al? Haal dan Opschuiven en Wie heeft dat? uit de stapel. Gebruik de dobbelsteen op deze site voor de opdrachten.</p>'
SEATED_BUTTONS='<div class="rounds"><a class="round r1" href="/?zit"><span><b>Start het spel</b>Zonder lopen staat dan aan</span></a><a class="round r2" href="/kerst-dobbelspel-zonder-lopen.pdf" download><span><b>Print het spel</b>Kaarten en regels in een pdf</span></a></div>'
def differences(Z,Y): return '<ul>'+''.join(f'<li>Ronde {r}, je gooit een {n}: {"".join(y)}</li>' for r in '123' for n,(z,y) in enumerate(zip(Z[r],Y[r]),1) if z!=y)+'</ul>'
def pages(Z,Y):
    return {
    '':dict(start='home',title='Kerst dobbelspel: regels, timer en dobbelsteen (gratis)',description='Speel het kerst dobbelspel met cadeautjes: pakken, ruilen en stelen in 3 rondes. Met alle regels, een timer en een online dobbelsteen. Gratis, zonder app.',questions=HOME_FAQ,page='timer',article=
      '<h2>Hoe werkt het kerst dobbelspel?</h2><p>Iedereen neemt 3 ingepakte cadeautjes mee. Je gooit om de beurt. Bij elk nummer hoort een opdracht: een cadeautje pakken, doorgeven, ruilen of stelen. Na 3 rondes is alles wat op jouw plek ligt van jou.</p>'
      '<h3 class="k1">Ronde 1: verzamelen</h3><p>Alle cadeautjes liggen in het midden. Jullie spelen door tot het midden leeg is.</p><h3 class="k2">Ronde 2: ruilen</h3><p>De timer loopt 30 minuten. Cadeautjes gaan open en wisselen van eigenaar. Gaat de timer af? Open dan alles wat nog dicht is.</p><h3 class="k3">Ronde 3: stelen</h3><p>Alles is open en niemand weet hoe lang de ronde duurt. Pas de laatste 2 minuten zie je de tijd aftellen. Zet het geluid aan, want het wordt spannend.</p>'
      f'<p>{A("/uitleg/","Bekijk alle regels per worp")}</p>'
      '<h2>Wat heb je nodig?</h2><ul><li>3 ingepakte cadeautjes per persoon</li><li>Een dobbelsteen, of de dobbelsteen op deze site</li><li>Een telefoon met het geluid aan, voor de timer</li><li>Actiekaarten, als je wilt</li></ul>'+PRINT+
      '<h2>Veelgestelde vragen</h2>'+faq(HOME_FAQ)+
      f'<h2>Meer dobbelspellen met cadeautjes</h2><ul><li>{A("/sinterklaas/","Sinterklaas dobbelspel")} voor pakjesavond</li><li>{A("/cadeau-dobbelspel/","Cadeau dobbelspel")} voor een verjaardag, het werk of oud en nieuw</li><li>{A("/zonder-lopen/","Dobbelspel zonder lopen")} voor ouderen en voor wie niet makkelijk opstaat</li><li>{A("/dobbelsteen/","Online dobbelsteen met opdrachten")}</li></ul>'),
    'uitleg':dict(start='rules',title='Kerst dobbelspel regels: wat doe je bij elke worp?',description='Alle regels van het kerst dobbelspel op een rij. Zie per ronde wat je doet bij elk nummer op de dobbelsteen: cadeautjes pakken, ruilen, doorgeven of stelen.',page='',article='',crumb='Regels'),
    'dobbelsteen':dict(start='die',title='Online dobbelsteen met opdrachten voor het dobbelspel',description='Gooi de online dobbelsteen en hoor meteen je opdracht. Voor het kerst dobbelspel en Sinterklaas dobbelspel met cadeautjes. Gratis, ook samen op meer telefoons.',page='die',crumb='Dobbelsteen',article=
      '<h2>Een dobbelsteen die zegt wat je moet doen</h2><p>Kies de ronde en tik op de dobbelsteen. Hij rolt en leest je opdracht voor. Handig als je geen dobbelsteen hebt, of als je er met een grote groep twee tegelijk wilt gebruiken.</p><p>Speel je met meer telefoons? Open de site op elke telefoon en tik op Doe mee. Dan rolt de dobbelsteen bij iedereen in jouw spel.</p>'
      '<h2>Alle opdrachten van het dobbelspel</h2>'+tasks(Z)+f'<p>{A("/uitleg/","Naar alle regels")}</p>'),
    'sinterklaas':dict(standalone=True,title='Sinterklaas dobbelspel: regels, timer en dobbelsteen',description='Het Sinterklaas dobbelspel voor pakjesavond: regels voor 3 rondes, opdrachten per worp, tips met kinderen en een gratis timer en online dobbelsteen.',h1='Sinterklaas dobbelspel',questions=SINTERKLAAS_FAQ,crumb='Sinterklaas dobbelspel',article=
      '<p class="subtitle">Voor pakjesavond met de familie, vrienden of collega’s. Met alle opdrachten, een timer en een dobbelsteen op je telefoon.</p>BUTTONS'
      '<h2>Zo speel je het</h2><p>Iedereen koopt 3 kleine cadeautjes en pakt ze in. Alles gaat in een grote zak of in het midden van de kring. De jongste begint. Gooi, doe de opdracht en geef de dobbelsteen door naar links.</p>'
      '<h2>De opdrachten per worp</h2>'+tasks(Z)+f'<p>Een 1 is een actiekaart. {A("/uitleg/","Bij de uitleg")} staan alle kaarten. Speel je zonder kaarten? Gooi dan opnieuw.</p>'
      +PRINT+'<h2>Zo maak je er echt pakjesavond van</h2><ul><li>Doe bij een paar cadeautjes een gedicht. Wie het pakje opent, leest het voor.</li><li>Gebruik een jute zak. Je mag voelen, maar niet kijken.</li><li>Gooit iemand een 6? Dan krijgt iedereen een pepernoot.</li><li>Stop er een paar gekke cadeautjes bij. Die wil niemand houden, en juist dat maakt ronde 3 leuk.</li></ul>'
      '<h2>Met kinderen spelen</h2><p>Kleine kinderen vinden het vaak niet leuk als hun cadeautje wordt gestolen. Speel dan alleen ronde 1 en ronde 2, en stop ronde 2 na een kwartier. Spreek ook af dat ieder kind zijn eerste cadeautje mag houden.</p>'
      '<p>Het aftellen in ronde 3 op deze site is een beetje eng. Zet voor kleine kinderen liever een gewone wekker.</p>'
      '<h2>Veelgestelde vragen</h2>'+faq(SINTERKLAAS_FAQ)),
    'cadeau-dobbelspel':dict(standalone=True,title='Cadeau dobbelspel: spelregels en ideeën voor cadeautjes',description='Speel een cadeau dobbelspel (kado dobbelspel) op een verjaardag, met kerst of op het werk. Met spelregels, cadeau-ideeën, een timer en een dobbelsteen.',h1='Cadeau dobbelspel',questions=PRESENT_FAQ,crumb='Cadeau dobbelspel',article=
      '<p class="subtitle">Een dobbelspel met cadeautjes werkt het hele jaar door: op een verjaardag, met kerst, op het werk of met oud en nieuw.</p>BUTTONS'
      '<h2>Het spel in het kort</h2><ol><li>Iedereen legt 3 ingepakte cadeautjes in het midden.</li><li>Ronde 1: gooi en pak tot het midden leeg is.</li><li>Ronde 2: open, ruil en steel. Na 30 minuten open je alles wat nog dicht is.</li><li>Ronde 3: steel wat je wilt hebben. Niemand weet wanneer de tijd om is.</li></ol>'
      f'<p>{A("/uitleg/","Alle opdrachten per worp")} staan bij de uitleg.</p>'
      '<h2>Hoeveel cadeautjes heb je nodig?</h2><table><thead><tr><th>Mensen</th><th>3 per persoon</th><th>2 per persoon</th></tr></thead><tbody>'+''.join(f'<tr><td>{n}</td><td>{n*3}</td><td>{n*2}</td></tr>' for n in(4,6,8,10,12))+'</tbody></table><p>Heb je weinig tijd? Kies dan 2 per persoon. Ronde 1 is dan een stuk korter.</p>'
      +PRINT+'<h2>Ideeën voor cadeautjes</h2><h3>Tot €5</h3><p>Een kaars, gekke sokken, chocola, een kaartspel, een plantje, een ijskrabber of een flesje bubbelbad.</p><h3>€5 tot €15</h3><p>Een spelletje, een boek, een fles wijn, een powerbank, een mok met iets lekkers erin of een cadeaubon.</p><h3>Zelfgemaakt</h3><p>Een pot koekjes, een tegoedbon voor een avond oppassen of een zelf ingelijste foto van de groep.</p><p>Doe er ook iets lelijks bij. Een cadeau dat niemand wil hebben, gaat de hele avond rond.</p>'
      '<h2>Voor elke gelegenheid</h2><h3>Verjaardag</h3><p>De jarige begint. Aan het eind mag de jarige nog één cadeautje ruilen met wie hij of zij wil.</p><h3>Op het werk</h3><p>Spreek een laag bedrag af en koop iets dat bij iedereen past. Speel ronde 1 en 2, dan ben je in iets meer dan een uur klaar.</p><h3>Oud en nieuw</h3><p>Begin rond half tien. Dan is het spel ruim voor twaalf uur klaar.</p><h3>Sinterklaas</h3>'
      f'<p>Daar is een aparte pagina voor: het {A("/sinterklaas/","Sinterklaas dobbelspel")}.</p>'
      '<h2>Veelgestelde vragen</h2>'+faq(PRESENT_FAQ)),
    'zonder-lopen':dict(standalone=True,title='Dobbelspel met cadeautjes voor ouderen, zonder lopen',description='Het dobbelspel met cadeautjes voor wie niet goed ter been is. Iedereen blijft zitten en geeft de cadeautjes door. Met regels, timer en een gratis pdf.',h1='Dobbelspel zonder lopen',questions=SEATED_FAQ,crumb='Dobbelspel zonder lopen',buttons=SEATED_BUTTONS,article=
      '<p class="subtitle">Voor opa en oma, voor wie in een rolstoel zit en voor een volle huiskamer. Iedereen blijft zitten en de cadeautjes gaan rond.</p>BUTTONS'
      '<h2>Wat is er anders?</h2><p>In het gewone spel ga je soms op een andere plek zitten. Hier geven jullie de cadeautjes door. Dat gebeurt bij deze worpen:</p>'+differences(Z,Y)+
      '<p>Ook 2 actiekaarten zijn anders. Bij Doorgeven geeft iedereen alle cadeautjes door. Bij Wie heeft dat? doen alleen de mensen mee die iets hebben wat jij noemt, zoals een bril.</p>'
      '<h2>Zo maak je het makkelijk</h2><ul><li>Zet de stoelen dicht bij elkaar, rond een tafel.</li><li>Geef iedereen een tas of doos voor de cadeautjes. Dan geef je alles in één keer door.</li><li>Zit iemand ver weg? Geef het cadeautje via de anderen door.</li><li>Kies lichte cadeautjes. Een zware fles is lastig om door te geven.</li><li>Zet op één telefoon Lees alles aan. Die zegt dan bij elke worp hardop wat je moet doen.</li></ul>'
      '<h2>De opdrachten per worp</h2>'+tasks(Y)+
      '<h2>Zo zet je het aan</h2><p>Zet op de beginpagina Zonder lopen aan. Dat geldt voor alle telefoons in jullie spel. De dobbelsteen en de uitleg gebruiken dan de regels van deze pagina.</p>'
      +PRINT_SEATED+'<h2>Veelgestelde vragen</h2>'+faq(SEATED_FAQ)),
    }
