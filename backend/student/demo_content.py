"""Contenu pédagogique de démonstration : Informatique, S1, Université Démo des Sciences."""

# Chaque matière : nom, coefficient, cours (titre, description) et chapitres.
# Chaque chapitre : titre, résumé, sections (titre, texte) du PDF.
CATALOG = [
    {
        'name': 'Algorithmique et programmation',
        'coefficient': 3,
        'course': ('Introduction à l’algorithmique', 'Variables, structures de contrôle, fonctions et tableaux en Python.'),
        'chapters': [
            ('Variables et types', 'Déclarer, affecter et convertir des valeurs.', [
                ('Notion de variable', 'Une variable associe un nom à une valeur stockée en mémoire. En Python, le type est déterminé par la valeur affectée : entier (int), réel (float), chaîne (str) ou booléen (bool).'),
                ('Affectation', 'L’instruction x = 5 range la valeur 5 dans x. L’affectation n’est pas une égalité mathématique : x = x + 1 augmente x de un.'),
                ('Conversions', 'int("12") convertit une chaîne en entier, str(3.5) produit la chaîne "3.5". Une conversion impossible lève une erreur ValueError.'),
            ]),
            ('Structures conditionnelles et boucles', 'if / elif / else, boucles for et while.', [
                ('Conditions', 'if teste une expression booléenne. elif enchaîne d’autres tests, else traite le cas restant. L’indentation délimite les blocs.'),
                ('Boucle for', 'for i in range(n) répète un bloc n fois. On l’utilise lorsque le nombre d’itérations est connu à l’avance.'),
                ('Boucle while', 'while condition répète tant que la condition est vraie. Il faut s’assurer que la condition finit par devenir fausse pour éviter une boucle infinie.'),
                ('Invariant de boucle', 'Un invariant est une propriété vraie avant et après chaque itération. Il permet de prouver qu’un algorithme est correct.'),
            ]),
            ('Fonctions et tableaux', 'Découper un programme, parcourir et trier une liste.', [
                ('Fonctions', 'def nom(paramètres): définit une fonction. return renvoie un résultat. Une bonne fonction fait une seule chose et porte un nom explicite.'),
                ('Listes', 'Une liste Python est un tableau dynamique : L[0] est le premier élément, len(L) la taille, L.append(x) ajoute un élément.'),
                ('Recherche et tri', 'La recherche séquentielle parcourt la liste en O(n). La recherche dichotomique, sur une liste triée, divise l’intervalle par deux à chaque étape : O(log n). Le tri par sélection place à chaque tour le minimum restant en tête : O(n²).'),
            ]),
        ],
    },
    {
        'name': 'Analyse 1',
        'coefficient': 3,
        'course': ('Analyse réelle — fonctions d’une variable', 'Suites, limites, continuité, dérivation et intégration.'),
        'chapters': [
            ('Suites numériques', 'Convergence, suites monotones et bornées.', [
                ('Définition', 'Une suite réelle est une application de N dans R. On note u_n son terme général.'),
                ('Convergence', 'u_n converge vers l si, pour tout epsilon > 0, il existe un rang N tel que |u_n - l| < epsilon pour tout n ≥ N.'),
                ('Théorème de la limite monotone', 'Toute suite croissante et majorée converge. Toute suite décroissante et minorée converge.'),
            ]),
            ('Limites et continuité', 'Limites de fonctions, théorème des valeurs intermédiaires.', [
                ('Limite en un point', 'f admet la limite l en a si f(x) se rapproche de l lorsque x se rapproche de a. Les opérations usuelles (somme, produit, quotient) se comportent bien sauf formes indéterminées.'),
                ('Continuité', 'f est continue en a si sa limite en a vaut f(a). Les polynômes, l’exponentielle, sinus et cosinus sont continus sur R.'),
                ('Valeurs intermédiaires', 'Si f est continue sur [a, b] et si k est compris entre f(a) et f(b), il existe c dans [a, b] tel que f(c) = k.'),
            ]),
            ('Dérivation', 'Nombre dérivé, règles de calcul, variations.', [
                ('Nombre dérivé', 'f est dérivable en a si le taux d’accroissement (f(a+h) - f(a)) / h admet une limite finie quand h tend vers 0.'),
                ('Règles de calcul', '(u + v)’ = u’ + v’ ; (uv)’ = u’v + uv’ ; (u/v)’ = (u’v - uv’)/v² ; (g o f)’ = f’ × (g’ o f).'),
                ('Variations', 'Si f’ > 0 sur un intervalle, f y est strictement croissante. Un extremum local intérieur annule la dérivée.'),
            ]),
            ('Intégration', 'Primitives, intégrale de Riemann, intégration par parties.', [
                ('Primitives', 'F est une primitive de f si F’ = f. Deux primitives d’une même fonction diffèrent d’une constante.'),
                ('Théorème fondamental', 'Si f est continue sur [a, b] et F une primitive de f, l’intégrale de a à b de f vaut F(b) - F(a).'),
                ('Intégration par parties', 'Si u et v sont de classe C1 sur [a, b], l’intégrale de a à b de u’v vaut [uv] de a à b moins l’intégrale de a à b de uv’. On choisit v facile à dériver et u’ facile à intégrer.'),
                ('Exemple', 'Pour calculer l’intégrale de 0 à 1 de x e^x dx, on pose v = x et u’ = e^x. On obtient [x e^x] de 0 à 1 moins l’intégrale de e^x, soit e - (e - 1) = 1.'),
            ]),
        ],
    },
    {
        'name': 'Architecture des ordinateurs',
        'coefficient': 2,
        'course': ('Du binaire au processeur', 'Représentation de l’information, logique booléenne et organisation d’un processeur.'),
        'chapters': [
            ('Représentation des nombres', 'Binaire, hexadécimal, complément à deux.', [
                ('Bases', 'Un nombre s’écrit dans une base b avec des chiffres de 0 à b-1. 13 en base 10 s’écrit 1101 en base 2 et D en base 16.'),
                ('Complément à deux', 'Sur n bits, un entier négatif -x est codé par 2^n - x. On l’obtient en inversant les bits puis en ajoutant 1.'),
            ]),
            ('Logique booléenne', 'Portes logiques, tables de vérité, simplification.', [
                ('Opérateurs', 'ET, OU, NON, OU exclusif. Toute fonction logique peut s’écrire avec des portes NON-ET uniquement.'),
                ('Simplification', 'Les lois de De Morgan et les tableaux de Karnaugh permettent de réduire le nombre de portes d’un circuit.'),
            ]),
            ('Le processeur', 'Cycle d’exécution, registres, mémoire.', [
                ('Architecture de von Neumann', 'Programme et données partagent la même mémoire. Le processeur répète : chercher l’instruction, la décoder, l’exécuter.'),
                ('Registres et mémoire cache', 'Les registres sont les mémoires les plus rapides. Le cache réduit le temps d’accès à la mémoire principale grâce à la localité des accès.'),
            ]),
        ],
    },
    {
        'name': 'Probabilités et statistiques',
        'coefficient': 2,
        'course': ('Probabilités discrètes', 'Dénombrement, probabilités, variables aléatoires et lois discrètes.'),
        'chapters': [
            ('Dénombrement', 'Permutations, arrangements, combinaisons.', [
                ('Principe multiplicatif', 'Si une expérience se décompose en étapes successives à n1, n2, … issues, le nombre total d’issues est n1 × n2 × …'),
                ('Combinaisons', 'Le nombre de façons de choisir k éléments parmi n, sans ordre, est C(n, k) = n! / (k! (n-k)!).'),
            ]),
            ('Lois discrètes', 'Bernoulli, binomiale, géométrique, Poisson.', [
                ('Variable aléatoire', 'Une variable aléatoire discrète X prend des valeurs x_i avec des probabilités p_i dont la somme vaut 1. Son espérance est E(X) = somme des x_i p_i.'),
                ('Loi de Bernoulli', 'X vaut 1 avec probabilité p et 0 sinon. E(X) = p et V(X) = p(1-p).'),
                ('Loi binomiale', 'X compte le nombre de succès dans n épreuves de Bernoulli indépendantes de paramètre p : P(X = k) = C(n, k) p^k (1-p)^(n-k). E(X) = np et V(X) = np(1-p).'),
                ('Loi de Poisson', 'P(X = k) = e^(-lambda) lambda^k / k!. Elle modélise un nombre d’événements rares sur un intervalle. E(X) = V(X) = lambda.'),
                ('Méthode', 'Pour reconnaître une loi : identifier l’expérience répétée, vérifier l’indépendance, préciser ce que compte X, puis donner les paramètres.'),
            ]),
            ('Statistique descriptive', 'Moyenne, médiane, variance, écart type.', [
                ('Indicateurs de position', 'La moyenne est sensible aux valeurs extrêmes, la médiane ne l’est pas.'),
                ('Indicateurs de dispersion', 'La variance est la moyenne des carrés des écarts à la moyenne. L’écart type est sa racine carrée.'),
            ]),
        ],
    },
    {
        'name': 'Anglais technique',
        'coefficient': 1,
        'course': ('Technical English for Computer Science', 'Vocabulaire informatique, lecture de documentation et rédaction.'),
        'chapters': [
            ('Reading documentation', 'Comprendre une documentation technique en anglais.', [
                ('Key vocabulary', 'Function, argument, return value, deprecated, release notes, issue, pull request.'),
                ('Strategy', 'Lire d’abord le résumé et les exemples, puis les paramètres. Repérer les mots must, should et may qui indiquent le niveau d’obligation.'),
            ]),
            ('Writing a bug report', 'Décrire clairement un problème.', [
                ('Structure', 'Title, steps to reproduce, expected behaviour, actual behaviour, environment.'),
            ]),
        ],
    },
]

# Matières génériques pour les autres filières (S1), sans notes.
GENERIC = {
    'Mathématiques appliquées': ['Algèbre linéaire 1', 'Analyse 1', 'Introduction à Python'],
    'Physique-Chimie': ['Mécanique du point', 'Chimie générale', 'Outils mathématiques'],
    'Développement des systèmes informatiques': ['Bases de la programmation', 'Bases de données', 'Développement web 1'],
    'Réseaux et sécurité': ['Réseaux locaux', 'Systèmes d’exploitation', 'Bases de la cybersécurité'],
    'Data science et IA': ['Statistiques pour la data', 'Programmation Python', 'Algèbre pour l’IA'],
}
