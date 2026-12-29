// The original application's version checks and tab state must not clear the host's storage.
export function createLegacyStorage(native, prefix='appsec-legacy:') {
  const keys=()=>Object.keys(native).filter(k=>k.startsWith(prefix)).map(k=>k.slice(prefix.length))
  const methods={
    getItem:key=>native.getItem(prefix+key),setItem:(key,value)=>native.setItem(prefix+key,String(value)),
    removeItem:key=>native.removeItem(prefix+key),clear:()=>keys().forEach(key=>native.removeItem(prefix+key)),
    key:index=>keys()[index]??null
  }
  return new Proxy(methods,{
    get(target,key){if(key==='length')return keys().length;return key in target?target[key]:typeof key==='string'?native.getItem(prefix+key):undefined},
    ownKeys:keys,getOwnPropertyDescriptor:(_target,key)=>({configurable:true,enumerable:true,value:native.getItem(prefix+key)}),
    set(_target,key,value){native.setItem(prefix+key,String(value));return true},
    deleteProperty(_target,key){native.removeItem(prefix+key);return true}
  })
}
