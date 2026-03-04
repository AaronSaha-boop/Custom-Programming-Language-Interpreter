function parseExpression(program) {
    program = skipSpace(program);
    let match, expr;
    if (match = /^"([^"]*)"/.exec(program)) {
      expr = {type: "value", value: match[1]};
    // matches litteral strings or numbers expressed as strings within ""
    } else if (match = /^\d+\b/.exec(program)) {
      expr = {type: "value", value: Number(match[0])};
    // matches only raw number 
    } else if (match = /^[^\s(),#"]+/.exec(program)) {
      expr = {type: "word", name: match[0]};
    // holds the identifiers name as a string
    } else {
      throw new SyntaxError("Unexpected syntax: " + program);
    }
  
    return parseApply(expr, program.slice(match[0].length));
}
  
function skipSpace(string) {
  let skippable = string.match(/^(\s|#.*)*/);
  //matches #comments and spaces from string and stores it into skippable
  return string.slice(skippable[0].length);
  //skippable[0].length gives the correct number of charectors to skip
}

  function parseApply(expr, program) {
    program = skipSpace(program);
    if (program[0] != "(") {
      return {expr: expr, rest: program};
      //if not ( it is not a expression 
    }
    program = skipSpace(program.slice(1));
    // skips the parenthesis
    expr = {type: "apply", operator: expr, args: []};
    while (program[0] != ")") {
      //recursivly calls parsExpresion to parse each expression till a closing ) is found
      let arg = parseExpression(program);
      expr.args.push(arg.expr);
      // takes the 
      program = skipSpace(arg.rest);
      if (program[0] == ",") {
        program = skipSpace(program.slice(1));
      } else if (program[0] != ")") {
        throw new SyntaxError("Expected ',' or ')'");
      }
    }
    return parseApply(expr, program.slice(1));
    //because a expresion can be in a expression it need to be called again
  }

  function parse(program) {
    let {expr, rest} = parseExpression(program);
    //parse apply is what returns here if no opening ( is found
    if (skipSpace(rest).length > 0) {
      throw new SyntaxError("Unexpected text after program");
    }
    return expr;
  }
  
console.log(parse("+(a, 10)"))

const specialForms = Object.create(null);

function evaluate(expr, scope) {
// expr is a object that depends on what parseexpression returns
  if (expr.type == "value") {
    return expr.value;
  //returns the litteral value
  } else if (expr.type == "word") {
  //checks if the binding is in scope then fetches the binding value
    if (expr.name in scope) {
      return scope[expr.name];
    } else {
      throw new ReferenceError(
        `Undefined binding: ${expr.name}`);
    }
  } else if (expr.type == "apply") {
    // this works with () 
    let {operator, args} = expr;
    if (operator.type == "word" &&
      operator.name in specialForms) {
      // works with functions reserved by special forms
      return specialForms[operator.name](expr.args, scope);
    } else {
      let op = evaluate(operator, scope);
      if (typeof op == "function") {
      //where you made your own functions 
        return op(...args.map(arg => evaluate(arg, scope)));
      } else {
        throw new TypeError("Applying a non-function.");
      }
    }
  } 
}

specialForms.if = (args, scope) => {
    if (args.length != 3) {
      throw new SyntaxError("Wrong number of args to if");
    } else if (evaluate(args[0], scope) !== false) {
      return evaluate(args[1], scope);
    } else {
      return evaluate(args[2], scope);
    }
  };

  specialForms.while = (args, scope) => {
    if (args.length != 2) {
      throw new SyntaxError("Wrong number of args to while");
    }
    while (evaluate(args[0], scope) !== false) {
      evaluate(args[1], scope);
    }
  
    // Since undefined does not exist in Egg, we return false,
    // for lack of a meaningful result
    return false;
  };

  specialForms.do = (args, scope) => {
    let value = false;
    for (let arg of args) {
      value = evaluate(arg, scope);
    }
    return value;
  };

  specialForms.define = (args, scope) => {
    if (args.length != 2 || args[0].type != "word") {
      throw new SyntaxError("Incorrect use of define");
    }
    let value = evaluate(args[1], scope);
    scope[args[0].name] = value;
    return value;
  };

specialForms.fun = (args, scope) => {
  if (!args.length) {
    throw new SyntaxError("Functions need a body");
  }
  let body = args[args.length - 1];
  let params = args.slice(0, args.length - 1).map(expr => {
    if (expr.type != "word") {
      throw new SyntaxError("Parameter names must be words");
    }
    return expr.name;
  });

  return function(...args) {
    if (args.length != params.length) {
      throw new TypeError("Wrong number of arguments");
    }
    let localScope = Object.create(scope);
    for (let i = 0; i < args.length; i++) {
      localScope[params[i]] = args[i];
    }
    return evaluate(body, localScope);
  };
};

const topScope = Object.create(null);
//binding name globally that dont need special syntax
topScope.true = true;
topScope.false = false;

let prog = parse(`if(true, false, true)`);
console.log(evaluate(prog, topScope));
// → false

for (let op of ["+", "-", "*", "/", "==", "<", ">"]) {
    topScope[op] = Function("a, b", `return a ${op} b;`);
  }

  topScope.print = value => {
    console.log(value);
    return value;
  };

  function run(program) {
    return evaluate(parse(program), Object.create(topScope));
  }

topScope.array = (...values) => ({type: "array", elements: values});

topScope.length = array => {
  if (array.type === "array") return array.elements.length;
  throw new TypeError("Expected an array");
};

topScope.element = (array, i) => {
  if (array.type === "array") return array.elements[i];
  throw new TypeError("Expected an array");
};

  run(`
    do(define(total, 0),
       define(count, 1),
       while(<(count, 11),
             do(define(total, +(total, count)),
                define(count, +(count, 1)))),
       print(total))
    `);

run(`
do(define(sum, fun(array,
     do(define(i, 0),
        define(sum, 0),
        while(<(i, length(array)),
          do(define(sum, +(sum, element(array, i))),
             define(i, +(i, 1)))),
        sum))),
   print(sum(array(1, 2, 3))))
`);
    // → 55
