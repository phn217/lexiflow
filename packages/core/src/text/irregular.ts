/** "gốc: các dạng bất quy tắc". Viết dạng văn bản để dễ rà và dễ thêm. */
const TABLE = `
be: am is are was were been being
add: adds added adding
err: errs erred erring
have: has had having
do: does did done doing
go: goes went gone
say: said
make: made
get: got gotten
know: knew known
think: thought
take: took taken
see: saw seen
come: came
find: found
give: gave given
tell: told
feel: felt
become: became
leave: left
put: putting
mean: meant
keep: kept
let: letting
begin: began begun beginning
show: shown
hear: heard
run: ran running
hold: held
bring: brought
write: wrote written
sit: sat sitting
stand: stood
lose: lost
pay: paid
meet: met
set: setting
lead: led
understand: understood
speak: spoke spoken
spend: spent
grow: grew grown
win: won winning
buy: bought
send: sent
build: built
fall: fell fallen
cut: cutting
rise: rose risen
drive: drove driven
break: broke broken
wear: wore worn
choose: chose chosen
seek: sought
deal: dealt
fight: fought
throw: threw thrown
catch: caught
draw: drew drawn
eat: ate eaten
teach: taught
sell: sold
shoot: shot
forget: forgot forgotten
forgive: forgave forgiven
hide: hid hidden
hit: hitting
sing: sang sung
swim: swam swum swimming
fly: flew flown flies
drink: drank drunk
sleep: slept
wake: woke woken
arise: arose arisen
awake: awoke awoken
bear: bore borne
beat: beaten
bend: bent
bet: betting
bid: bade bidden bidding
bind: bound
bite: bit bitten
bleed: bled
blow: blew blown
breed: bred
burn: burnt
cling: clung
creep: crept
dig: dug digging
dream: dreamt
dwell: dwelt
feed: fed
flee: fled
fling: flung
forbid: forbade forbidden
foresee: foresaw foreseen
freeze: froze frozen
grind: ground
hang: hung
kneel: knelt
lay: laid
lean: leant
leap: leapt
learn: learnt
lend: lent
lie: lying lain
light: lit
mistake: mistook mistaken
mislead: misled
misunderstand: misunderstood
overcome: overcame
overtake: overtook overtaken
prove: proven
quit: quitting
ride: rode ridden
ring: rang rung
sew: sewn
shake: shook shaken
shed: shedding
shine: shone
shrink: shrank shrunk
shut: shutting
sink: sank sunk
slay: slew slain
slide: slid
smell: smelt
sow: sown
speed: sped
spell: spelt
spill: spilt
spin: spun spinning
spit: spat spitting
split: splitting
spoil: spoilt
spread: spreading
spring: sprang sprung
steal: stole stolen
stick: stuck
sting: stung
stink: stank stunk
stride: strode stridden
strike: struck stricken
strive: strove striven
swear: swore sworn
sweep: swept
swell: swollen
swing: swung
tear: tore torn
thrust: thrusting
tread: trod trodden
undergo: underwent undergone
undertake: undertook undertaken
undo: undid undone
uphold: upheld
upset: upsetting
weave: wove woven
weep: wept
wind: wound
withdraw: withdrew withdrawn
withhold: withheld
withstand: withstood
wring: wrung
die: dying
tie: tying
man: men
woman: women
child: children
person: people
foot: feet
tooth: teeth
goose: geese
mouse: mice
louse: lice
ox: oxen
life: lives
wife: wives
knife: knives
leaf: leaves
shelf: shelves
half: halves
wolf: wolves
loaf: loaves
thief: thieves
self: selves
calf: calves
scarf: scarves
analysis: analyses
thesis: theses
hypothesis: hypotheses
basis: bases
crisis: crises
axis: axes
diagnosis: diagnoses
synthesis: syntheses
parenthesis: parentheses
phenomenon: phenomena
criterion: criteria
datum: data
medium: media
bacterium: bacteria
curriculum: curricula
stratum: strata
cookie: cookies
calorie: calories
auntie: aunties
rookie: rookies
smoothie: smoothies
sweetie: sweeties
hippie: hippies
hoodie: hoodies
pixie: pixies
collie: collies
dixie: dixies
kelpie: kelpies
eyrie: eyries
girlie: girlies
softie: softies
meanie: meanies
horsie: horsies
talkie: talkies
techie: techies
stimulus: stimuli
nucleus: nuclei
fungus: fungi
alumnus: alumni
syllabus: syllabi
radius: radii
index: indices
appendix: appendices
matrix: matrices
vertex: vertices
good: better best
bad: worse worst
far: further farther furthest farthest
little: less least
many: more most
`;

export const IRREGULAR: ReadonlyMap<string, string> = new Map(
  TABLE.trim().split('\n').flatMap((line) => {
    const [base, forms] = line.split(': ') as [string, string];
    return forms.split(' ').map((form) => [form, base] as const);
  }),
);

/** Dạng bất quy tắc vốn là một từ độc lập và phần lớn được dùng như chính nó. */
export const STANDALONE: ReadonlySet<string> = new Set([
  'people', 'data', 'media', 'better', 'best', 'more', 'most', 'less', 'least', 'ground', 'bound', 'wound', 'further', 'worse', 'worst',
]);
