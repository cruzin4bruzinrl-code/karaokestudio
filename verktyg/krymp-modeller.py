import onnx,numpy as np,onnxruntime as o,os
from onnx import numpy_helper as nh,helper,TensorProto as T
def conv(f):
    m=onnx.load(f);g=m.graph;casts=[];k=0
    outs={x.name for x in g.output}
    for i,t in enumerate(list(g.initializer)):
        if t.data_type!=T.FLOAT: continue
        a=nh.to_array(t)
        if a.size<2048 or np.abs(a).max()>6e4: continue
        n=t.name;b=nh.from_array(a.astype(np.float16),n+'_f16');g.initializer[i].CopyFrom(b);casts.append(helper.make_node('Cast',[n+'_f16'],[n],to=T.FLOAT,name=n+'_c'));k+=1
        for x in list(g.input):
            if x.name==n:g.input.remove(x)
    for node in g.node:                       # vikter i Constant-noder
        if node.op_type=='Constant':
            for at in node.attribute:
                if at.name=='value' and at.t.data_type==T.FLOAT:
                    a=nh.to_array(at.t)
                    if a.size>=2048 and np.abs(a).max()<6e4:
                        on=node.output[0];at.t.CopyFrom(nh.from_array(a.astype(np.float16)));node.output[0]=on+'_f16';casts.append(helper.make_node('Cast',[on+'_f16'],[on],to=T.FLOAT,name=on+'_c'));k+=1
    old=list(g.node);del g.node[:]
    consts=[n for n in old if n.op_type=='Constant'];rest=[n for n in old if n.op_type!='Constant'];g.node.extend(consts+casts+rest)
    onnx.save(m,'small/'+f);print(f,k,os.path.getsize(f)>>20,'->',os.path.getsize('small/'+f)>>20)
for f in('Kim_Vocal_2.onnx','UVR_MDXNET_KARA_2.onnx','UVR_MDXNET_1_9703.onnx','base-decoder.int8.onnx','base-encoder.int8.onnx'):conv(f)
r=np.random.default_rng(0)
for f in('Kim_Vocal_2.onnx','UVR_MDXNET_KARA_2.onnx','UVR_MDXNET_1_9703.onnx','base-encoder.int8.onnx','base-decoder.int8.onnx'):
    A,B=(o.InferenceSession(p+f) for p in('','small/'))
    fd={}
    for x in A.get_inputs():
        s=[(1 if isinstance(d,str) or d is None else d) for d in x.shape]
        if f=='base-decoder.int8.onnx' and x.name=='tokens':s=[1,4]
        if f.startswith('base-enc'):s=[1,80,3000]
        fd[x.name]=(r.integers(0,5000,s) if 'int64' in x.type else r.standard_normal(s).astype('f4'))
    if 'decoder' in f and 'offset' in fd:fd['offset']=np.zeros([1]*1,dtype='i8')
    a=A.run(None,fd)[0];b=B.run(None,fd)[0];print(f,'avvikelse dB %.0f'%(10*np.log10(((a-b)**2).sum()/(a**2).sum())))
